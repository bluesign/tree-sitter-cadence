#include "tree_sitter/parser.h"

enum TokenType {
  VIEW_MODIFIER,
  ARGUMENT_LABEL,
  OPTIONAL_MARKER,     // Single ? for optional types
  NIL_COALESCING_OP,   // ?? for nil-coalescing operator
  FORCE_UNWRAP,        // ! for force unwrap (must be immediate, no whitespace)
};

void *tree_sitter_cadence_external_scanner_create() {
  return NULL;
}

void tree_sitter_cadence_external_scanner_destroy(void *payload) {}

unsigned tree_sitter_cadence_external_scanner_serialize(void *payload, char *buffer) {
  return 0;
}

void tree_sitter_cadence_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {}

static inline bool is_identifier_char(int32_t c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_';
}

static inline bool is_whitespace(int32_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\r';
}

// Check if the next characters match a keyword (advances with skip=true, so not included in token)
static bool check_keyword(TSLexer *lexer, const char *keyword) {
  for (int i = 0; keyword[i] != '\0'; i++) {
    if (lexer->lookahead != keyword[i]) return false;
    lexer->advance(lexer, true);
  }
  // Make sure it's not part of a longer identifier
  return !is_identifier_char(lexer->lookahead);
}

// Match and consume a keyword (advances with skip=false, so included in token)
static bool match_keyword(TSLexer *lexer, const char *keyword) {
  for (int i = 0; keyword[i] != '\0'; i++) {
    if (lexer->lookahead != keyword[i]) return false;
    lexer->advance(lexer, false);
  }
  // Make sure it's not part of a longer identifier
  return !is_identifier_char(lexer->lookahead);
}

// List of keywords that can be used as argument labels (excluding 'view' which is handled specially)
// These are reserved by the grammar's `word` directive but valid as labels in Cadence
static const char* KEYWORD_LABELS[] = {
  "from",    // used in: import X from Y, remove X from Y
  "to",      // used in: attach X to Y
  "result",  // used in: result expression
  "for",     // used in: for loops, attachment declaration
  "in",      // used in: for X in Y
  "self",    // used in: self expression
  "create",  // used in: create expression
  "destroy", // used in: destroy expression
  "attach",  // used in: attach expression
  "remove",  // used in: remove statement
  "emit",    // used in: emit statement
  "return",  // used in: return statement
  "if",      // used in: if statement
  "else",    // used in: else clause
  "while",   // used in: while statement
  "switch",  // used in: switch statement
  "case",    // used in: switch case
  "default", // used in: switch default
  "break",   // used in: break statement
  "continue",// used in: continue statement
  "let",     // used in: variable declaration
  "var",     // used in: variable declaration
  "fun",     // used in: function declaration
  "init",    // used in: init declaration
  "event",   // used in: event declaration
  "struct",  // used in: composite declaration
  "resource",// used in: composite declaration
  "contract",// used in: composite declaration
  "enum",    // used in: enum declaration
  "interface",// used in: interface declaration
  "entitlement",// used in: entitlement declaration
  "mapping", // used in: entitlement mapping
  "attachment",// used in: attachment declaration
  "transaction",// used in: transaction declaration
  "prepare", // used in: prepare block
  "execute", // used in: execute block
  "pre",     // used in: preconditions
  "post",    // used in: postconditions
  "priv",    // used in: access modifier
  "pub",     // used in: access modifier
  "access",  // used in: access modifier
  "static",  // used in: static modifier
  "native",  // used in: native modifier
  "import",  // used in: import declaration
  "as",      // used in: cast expression
  "nil",     // used in: nil literal
  "true",    // used in: bool literal
  "false",   // used in: bool literal
  "auth",    // used in: authorization
  "all",     // used in: access level
  "account", // used in: access level
  "include", // used in: entitlement mapping include
  "require", // used in: require entitlement
  NULL
};

// Main scan logic for view_modifier and argument_label
static bool scan_main(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  // Special handling for 'view' - it can be either:
  // 1. VIEW_MODIFIER when followed by 'fun', 'init', or 'access'
  // 2. ARGUMENT_LABEL when followed by ':'
  // 3. Just an identifier (let grammar handle it)
  if (lexer->lookahead == 'v' && (valid_symbols[VIEW_MODIFIER] || valid_symbols[ARGUMENT_LABEL])) {
    // Try to match "view"
    if (!match_keyword(lexer, "view")) {
      return false;
    }

    // Mark end of "view" token
    lexer->mark_end(lexer);

    // Skip whitespace to see what follows
    while (is_whitespace(lexer->lookahead)) {
      lexer->advance(lexer, true);
    }

    // Check what follows "view"
    if (lexer->lookahead == ':' && valid_symbols[ARGUMENT_LABEL]) {
      // "view:" - this is an argument label
      lexer->result_symbol = ARGUMENT_LABEL;
      return true;
    }

    if (valid_symbols[VIEW_MODIFIER]) {
      // Check for "fun", "init", or "access"
      if (lexer->lookahead == 'f' && check_keyword(lexer, "fun")) {
        lexer->result_symbol = VIEW_MODIFIER;
        return true;
      }
      if (lexer->lookahead == 'i' && check_keyword(lexer, "init")) {
        lexer->result_symbol = VIEW_MODIFIER;
        return true;
      }
      if (lexer->lookahead == 'a' && check_keyword(lexer, "access")) {
        lexer->result_symbol = VIEW_MODIFIER;
        return true;
      }
    }

    // "view" not followed by ':', 'fun', 'init', or 'access'
    // Don't match anything - let the grammar treat it as an identifier
    return false;
  }

  // Handle ARGUMENT_LABEL for other keywords: matches ONLY reserved keywords followed by ':'
  // This allows keywords like 'from', 'to', 'result' to be used as argument labels
  if (valid_symbols[ARGUMENT_LABEL]) {
    // Try each keyword
    for (int i = 0; KEYWORD_LABELS[i] != NULL; i++) {
      // Check if current position could match this keyword
      if (lexer->lookahead != KEYWORD_LABELS[i][0]) continue;

      if (match_keyword(lexer, KEYWORD_LABELS[i])) {
        // Mark end of keyword
        lexer->mark_end(lexer);

        // Skip whitespace between keyword and potential ':'
        while (is_whitespace(lexer->lookahead)) {
          lexer->advance(lexer, true);
        }

        // Check for ':'
        if (lexer->lookahead == ':') {
          lexer->result_symbol = ARGUMENT_LABEL;
          return true;
        }
      }
      // Keyword matched first char but didn't fully match, or matched but no ':'
      // Don't try other keywords - return false and let grammar handle it
      return false;
    }
  }

  // Handle VIEW_MODIFIER for non-'view' cases (shouldn't happen, but be safe)
  if (valid_symbols[VIEW_MODIFIER]) {
    // Already checked 'v' above, so this won't match "view" again
    return false;
  }

  return false;
}

// Separate entry point that doesn't skip whitespace for immediate tokens
bool tree_sitter_cadence_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  // Handle OPTIONAL_MARKER first WITHOUT skipping whitespace
  // This is crucial - optional_marker must be immediately after the type (no space)
  if (valid_symbols[OPTIONAL_MARKER] && lexer->lookahead == '?') {
    lexer->advance(lexer, false);
    lexer->mark_end(lexer);
    lexer->result_symbol = OPTIONAL_MARKER;
    return true;
  }

  // Handle FORCE_UNWRAP WITHOUT skipping whitespace
  // This is crucial - force unwrap ! must be immediately after the expression (no space)
  // This prevents "expr\n!other" from parsing as "expr!"
  // Also ensure ! is not part of != operator
  if (valid_symbols[FORCE_UNWRAP] && lexer->lookahead == '!') {
    lexer->advance(lexer, false);
    // Check if this is actually != operator
    if (lexer->lookahead == '=') {
      // This is != not force unwrap, let grammar handle it
      return false;
    }
    lexer->mark_end(lexer);
    lexer->result_symbol = FORCE_UNWRAP;
    return true;
  }

  // Now skip whitespace for other tokens
  while (is_whitespace(lexer->lookahead)) {
    lexer->advance(lexer, true);
  }

  // Handle NIL_COALESCING_OP - must be ?? with whitespace before
  if (valid_symbols[NIL_COALESCING_OP] && lexer->lookahead == '?') {
    lexer->advance(lexer, false);
    if (lexer->lookahead == '?') {
      lexer->advance(lexer, false);
      lexer->mark_end(lexer);
      lexer->result_symbol = NIL_COALESCING_OP;
      return true;
    }
    // Only one ?, not valid for nil-coalescing, backtrack handled by tree-sitter
    return false;
  }

  // Delegate to the main scan logic
  return scan_main(payload, lexer, valid_symbols);
}
