#include "tree_sitter/parser.h"

enum TokenType {
  VIEW_MODIFIER,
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

// Check if the next characters match a keyword (without advancing the lexer position)
static bool check_keyword(TSLexer *lexer, const char *keyword) {
  for (int i = 0; keyword[i] != '\0'; i++) {
    if (lexer->lookahead != keyword[i]) return false;
    lexer->advance(lexer, true);
  }
  // Make sure it's not part of a longer identifier
  return !is_identifier_char(lexer->lookahead);
}

bool tree_sitter_cadence_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  if (!valid_symbols[VIEW_MODIFIER]) {
    return false;
  }

  // Skip leading whitespace (tree-sitter doesn't skip extras before external scanners)
  while (is_whitespace(lexer->lookahead)) {
    lexer->advance(lexer, true);
  }

  // Check for "view"
  if (lexer->lookahead != 'v') return false;
  lexer->advance(lexer, false);

  if (lexer->lookahead != 'i') return false;
  lexer->advance(lexer, false);

  if (lexer->lookahead != 'e') return false;
  lexer->advance(lexer, false);

  if (lexer->lookahead != 'w') return false;
  lexer->advance(lexer, false);

  // Make sure "view" is not part of a longer identifier
  if (is_identifier_char(lexer->lookahead)) {
    return false;
  }

  // Mark end of "view" token
  lexer->mark_end(lexer);

  // Skip whitespace to look ahead for "fun" or "init"
  while (is_whitespace(lexer->lookahead)) {
    lexer->advance(lexer, true);
  }

  // Check for "fun" or "init" - view_modifier is valid before either
  if (lexer->lookahead == 'f') {
    // Check for "fun"
    if (check_keyword(lexer, "fun")) {
      lexer->result_symbol = VIEW_MODIFIER;
      return true;
    }
    return false;
  } else if (lexer->lookahead == 'i') {
    // Check for "init"
    if (check_keyword(lexer, "init")) {
      lexer->result_symbol = VIEW_MODIFIER;
      return true;
    }
    return false;
  }

  return false;
}
