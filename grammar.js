/**
 * @file Tree-sitter grammar for Cadence
 * @author Flow Foundation
 * @license Apache-2.0
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  // Lowest to highest precedence
  CONDITIONAL: 1,      // ?:
  OR: 2,               // ||
  AND: 3,              // &&
  COMPARISON: 4,       // == != < <= > >=
  BITWISE_OR: 5,       // |
  BITWISE_XOR: 6,      // ^
  BITWISE_AND: 7,      // &
  NIL_COALESCING: 8,   // ??
  SHIFT: 9,            // << >>
  ADDITIVE: 10,        // + -
  MULTIPLICATIVE: 11,  // * / %
  CAST: 12,            // as as? as!
  UNARY: 13,           // ! - & create destroy
  POSTFIX: 14,         // . ?. ! [] ()
  PRIMARY: 15,
};

module.exports = grammar({
  name: 'cadence',

  extras: $ => [
    /\s/,
    $.comment,
  ],

  supertypes: $ => [
    $.declaration,
    $.statement,
    $.expression,
    $.type,
    $.literal,
  ],

  inline: $ => [
    $._declaration_or_statement,
  ],

  conflicts: $ => [
    [$.function_type, $.parameter_list],
    [$._primary_expression, $.nominal_type],
    [$.binary_expression, $.destroy_expression, $.invocation_expression],
    [$.binary_expression, $.create_expression, $.invocation_expression],
    [$.binary_expression, $.unary_expression, $.invocation_expression],
    [$.binary_expression, $.reference_expression, $.invocation_expression],
    [$.binary_expression, $.invocation_expression],
    [$.binary_expression, $.attach_expression, $.invocation_expression],
    [$.type, $.instantiation_type],
    [$.declaration, $.statement],
    [$.optional_type, $.reference_type],
    [$.emit_statement, $.expression],
    [$.parameter, $.function_type_parameter],
  ],

  externals: $ => [
    $.view_modifier,
    $.argument_label,
    $.optional_marker,      // Single ? for optional types (handled by scanner to avoid ?? conflict)
    $.nil_coalescing_op,    // ?? operator (handled by scanner)
    $.force_unwrap,         // ! for force unwrap (must be immediate, no whitespace - handled by scanner)
  ],

  word: $ => $.identifier,

  rules: {
    // ==================== PROGRAM ====================
    // Semicolons are handled generically - they can appear between any declarations/statements
    source_file: $ => repeat(choice($.declaration, ';')),

    // ==================== DECLARATIONS ====================
    declaration: $ => choice(
      $.pragma_declaration,
      $.import_declaration,
      $.variable_declaration,
      $.function_declaration,
      $.event_declaration,
      $.composite_declaration,
      $.interface_declaration,
      $.entitlement_declaration,
      $.entitlement_mapping_declaration,
      $.attachment_declaration,
      $.transaction_declaration,
    ),

    event_declaration: $ => seq(
      optional($.access_modifier),
      'event',
      $.identifier,
      $.parameter_list,
    ),

    pragma_declaration: $ => seq(
      '#',
      $.expression,
    ),

    import_declaration: $ => seq(
      'import',
      choice(
        // import all from location
        seq($.string_expression),
        // import specific from location
        seq(
          optional(seq(
            commaSep1($.import_specifier),
            'from',
          )),
          choice($.string_expression, $.identifier, $.hex_literal),
        ),
      ),
    ),

    // import specifier: identifier or identifier as alias
    import_specifier: $ => seq(
      $.identifier,
      optional(seq('as', $.identifier)),
    ),

    variable_declaration: $ => prec.right(seq(
      optional($.access_modifier),
      optional($.static_modifier),
      optional($.native_modifier),
      choice('let', 'var'),
      $.identifier,
      optional($.type_annotation),
      optional(seq(
        '=',
        $.expression,
      )),
      optional(seq(
        '<-',
        $.expression,
      )),
    )),

    function_declaration: $ => prec.right(seq(
      // view can come before or after access modifier
      choice(
        seq(optional($.access_modifier), optional($.static_modifier), optional($.native_modifier), optional($.view_modifier)),
        seq($.view_modifier, optional($.access_modifier)),
      ),
      'fun',
      $.identifier,
      optional($.type_parameters),
      $.parameter_list,
      optional($.type_annotation),
      optional($.function_block),
    )),

    composite_declaration: $ => seq(
      optional($.access_modifier),
      field('kind', choice('struct', 'resource', 'contract', 'enum')),
      $.identifier,
      optional($.type_parameters),
      optional($.conformances),
      $.composite_body,
    ),

    composite_body: $ => seq(
      '{',
      repeat(choice(
        $.declaration,
        $.enum_case_declaration,
        $.special_function_declaration,
        $.require_entitlement_declaration,
        ';',  // semicolons can appear between any members
      )),
      '}',
    ),

    require_entitlement_declaration: $ => seq(
      'require',
      'entitlement',
      $.nominal_type,
    ),

    enum_case_declaration: $ => seq(
      optional($.access_modifier),
      'case',
      $.identifier,
    ),

    interface_declaration: $ => seq(
      optional($.access_modifier),
      field('kind', choice('struct', 'resource', 'contract')),
      'interface',
      $.identifier,
      optional($.type_parameters),
      optional($.conformances),
      $.interface_body,
    ),

    interface_body: $ => seq(
      '{',
      repeat(choice(
        $.declaration,
        $.special_function_declaration,
        $.interface_field_declaration,  // field declarations without let/var
        ';',  // semicolons can appear between any members
      )),
      '}',
    ),

    // Interface field declaration: access(all) fieldName: Type
    // Different from variable_declaration which requires let/var
    interface_field_declaration: $ => seq(
      optional($.access_modifier),
      $.identifier,
      $.type_annotation,
    ),

    entitlement_declaration: $ => seq(
      optional($.access_modifier),
      'entitlement',
      $.identifier,
    ),

    entitlement_mapping_declaration: $ => seq(
      optional($.access_modifier),
      'entitlement',
      'mapping',
      $.identifier,
      '{',
      repeat(choice(
        $.entitlement_mapping_element,
        $.entitlement_mapping_include,
      )),
      '}',
    ),

    entitlement_mapping_element: $ => seq(
      $.nominal_type,
      '->',
      $.nominal_type,
    ),

    entitlement_mapping_include: $ => seq(
      'include',
      $.nominal_type,
    ),

    attachment_declaration: $ => seq(
      optional($.access_modifier),
      'attachment',
      $.identifier,
      'for',
      $.type,
      optional($.conformances),
      $.composite_body,
    ),

    transaction_declaration: $ => seq(
      'transaction',
      optional($.parameter_list),
      '{',
      repeat(choice($.variable_declaration, ';')),
      optional($.prepare_block),
      optional($.pre_conditions),
      optional($.execute_block),
      optional($.post_conditions),
      '}',
    ),

    prepare_block: $ => seq(
      'prepare',
      $.parameter_list,
      $.block,
    ),

    execute_block: $ => seq(
      'execute',
      $.block,
    ),

    special_function_declaration: $ => choice(
      $.init_declaration,
      $.destroy_declaration,
    ),

    init_declaration: $ => prec.right(seq(
      optional($.access_modifier),
      optional($.view_modifier),
      'init',
      $.parameter_list,
      optional($.function_block),
    )),

    destroy_declaration: $ => prec.right(seq(
      'destroy',
      $.parameter_list,
      optional($.function_block),
    )),

    // ==================== MODIFIERS ====================
    access_modifier: $ => choice(
      'pub',
      'priv',
      seq('access', '(', $.access_level, ')'),
    ),

    access_level: $ => choice(
      'all',
      'account',
      'contract',
      'self',
      $.entitlement_access,
      seq('mapping', $.identifier),
    ),

    entitlement_access: $ => choice(
      $.nominal_type,
      seq($.nominal_type, repeat1(seq(',', $.nominal_type))),  // conjunction
      seq($.nominal_type, repeat1(seq('|', $.nominal_type))),  // disjunction
    ),

    static_modifier: $ => 'static',
    native_modifier: $ => 'native',
    // view_modifier is handled by external scanner (soft keyword)

    // ==================== TYPE PARAMETERS ====================
    type_parameters: $ => seq(
      '<',
      commaSep1($.type_parameter),
      '>',
    ),

    type_parameter: $ => seq(
      $.identifier,
      optional($.type_bound),
    ),

    type_bound: $ => seq(
      ':',
      $.type,
    ),

    // ==================== PARAMETERS ====================
    parameter_list: $ => seq(
      '(',
      optional(seq(commaSep1($.parameter), optional(','))),  // allow trailing comma
      ')',
    ),

    parameter: $ => seq(
      optional($.identifier),  // label
      $.identifier,            // name
      ':',
      $.type,
      optional(seq('=', $.expression)),  // default value
    ),

    // ==================== CONFORMANCES ====================
    conformances: $ => seq(
      ':',
      commaSep1($.nominal_type),
    ),

    // ==================== TYPES ====================
    type: $ => choice(
      $.nominal_type,
      $.optional_type,
      $.variable_sized_type,
      $.constant_sized_type,
      $.dictionary_type,
      $.function_type,
      $.reference_type,
      $.intersection_type,
      $.instantiation_type,
      $.parenthesized_type,
    ),

    // nominal_type captures qualified type names like Foo.Bar
    // Uses prec.right to prefer continuing with .identifier in type contexts
    nominal_type: $ => prec.right(seq(
      optional('@'),  // resource annotation
      $.identifier,
      repeat(seq('.', $.identifier)),
    )),

    // prec.right with high precedence to greedily consume ? after a type
    // Uses external scanner's optional_marker to properly handle ?? vs ?
    // The scanner emits single ? when in type context, avoiding conflict with ?? nil-coalescing
    // This also distinguishes optional types (Bool?) from ternary expressions (Bool ? x : y)
    optional_type: $ => prec.right(PREC.POSTFIX + 1, seq(
      $.type,
      $.optional_marker,
    )),

    variable_sized_type: $ => seq(
      optional('@'),  // resource annotation
      '[',
      $.type,
      ']',
    ),

    constant_sized_type: $ => seq(
      '[',
      $.type,
      ';',
      $.expression,
      ']',
    ),

    dictionary_type: $ => seq(
      optional('@'),  // resource annotation
      '{',
      $.type,
      ':',
      $.type,
      '}',
    ),

    function_type: $ => prec.right(seq(
      optional($.view_modifier),
      'fun',
      optional($.type_parameters),
      '(',
      optional(commaSep1($.function_type_parameter)),
      ')',
      optional(seq(':', $.type)),
    )),

    function_type_parameter: $ => seq(
      optional(seq($.identifier, ':')),
      $.type,
    ),

    reference_type: $ => seq(
      optional($.authorization),
      '&',
      $.type,
    ),

    authorization: $ => seq(
      'auth',
      '(',
      $.entitlement_set,
      ')',
    ),

    entitlement_set: $ => choice(
      'mapping',
      seq($.nominal_type, repeat(seq(choice(',', '|'), $.nominal_type))),
    ),

    intersection_type: $ => seq(
      optional('@'),  // resource annotation
      '{',
      commaSep1($.nominal_type),
      '}',
    ),

    instantiation_type: $ => seq(
      $.nominal_type,
      '<',
      commaSep1($.type),
      '>',
    ),

    parenthesized_type: $ => seq(
      '(',
      $.type,
      ')',
    ),

    type_annotation: $ => seq(
      ':',
      $.type,
    ),

    // ==================== STATEMENTS ====================
    statement: $ => choice(
      $.return_statement,
      $.break_statement,
      $.continue_statement,
      $.if_statement,
      $.switch_statement,
      $.while_statement,
      $.for_statement,
      $.emit_statement,
      $.assignment_statement,
      $.swap_statement,
      $.remove_statement,
      $.expression_statement,
      $.variable_declaration,
    ),

    _declaration_or_statement: $ => choice(
      $.declaration,
      $.statement,
    ),

    block: $ => seq(
      '{',
      repeat(choice($._declaration_or_statement, ';')),
      '}',
    ),

    function_block: $ => seq(
      '{',
      optional($.pre_conditions),
      optional($.post_conditions),
      repeat(choice($._declaration_or_statement, ';')),
      '}',
    ),

    pre_conditions: $ => seq(
      'pre',
      '{',
      repeat($.condition),
      '}',
    ),

    post_conditions: $ => seq(
      'post',
      '{',
      repeat($.condition),
      '}',
    ),

    condition: $ => prec.right(seq(
      $.expression,
      optional(seq(':', $.expression)),
    )),

    return_statement: $ => prec.right(seq(
      'return',
      optional($.expression),
    )),

    break_statement: $ => 'break',

    continue_statement: $ => 'continue',

    if_statement: $ => prec.right(seq(
      'if',
      choice(
        $.expression,
        seq(choice('let', 'var'), $.identifier, optional($.type_annotation), choice('=', '<-'), $.expression),
      ),
      $.block,
      optional(seq(
        'else',
        choice($.block, $.if_statement),
      )),
    )),

    switch_statement: $ => seq(
      'switch',
      $.expression,
      '{',
      repeat($.switch_case),
      optional($.default_case),
      '}',
    ),

    switch_case: $ => seq(
      'case',
      $.expression,
      ':',
      repeat(choice($._declaration_or_statement, ';')),
    ),

    default_case: $ => seq(
      'default',
      ':',
      repeat(choice($._declaration_or_statement, ';')),
    ),

    while_statement: $ => seq(
      'while',
      $.expression,
      $.block,
    ),

    for_statement: $ => seq(
      'for',
      $.identifier,
      optional(seq(',', $.identifier)),  // optional index: for i, value in ...
      'in',
      $.expression,
      $.block,
    ),

    emit_statement: $ => prec.right(seq(
      'emit',
      $.invocation_expression,
    )),

    assignment_statement: $ => seq(
      $.expression,
      '=',
      $.expression,
    ),

    swap_statement: $ => seq(
      $.expression,
      '<->',
      $.expression,
    ),

    remove_statement: $ => seq(
      'remove',
      $.type,
      'from',
      $.expression,
    ),

    expression_statement: $ => $.expression,

    // ==================== EXPRESSIONS ====================
    expression: $ => choice(
      $.conditional_expression,
      $.binary_expression,
      $.unary_expression,
      $.casting_expression,
      $.create_expression,
      $.destroy_expression,
      $.reference_expression,
      $.force_expression,
      $.attach_expression,
      $.member_expression,
      $.optional_member_expression,
      $.index_expression,
      $.invocation_expression,
      $.move_expression,
      $.force_move_expression,
      $._primary_expression,
    ),

    _primary_expression: $ => choice(
      $.identifier,
      $.literal,
      $.function_expression,
      $.parenthesized_expression,
      $.path_expression,
      $.self_expression,
      $.result_expression,
    ),

    parenthesized_expression: $ => seq(
      '(',
      optional($.expression),
      ')',
    ),

    self_expression: $ => 'self',
    result_expression: $ => 'result',

    // Conditional (ternary)
    conditional_expression: $ => prec.right(PREC.CONDITIONAL, seq(
      $.expression,
      '?',
      $.expression,
      ':',
      $.expression,
    )),

    // Binary expressions
    binary_expression: $ => choice(
      prec.left(PREC.OR, seq($.expression, '||', $.expression)),
      prec.left(PREC.AND, seq($.expression, '&&', $.expression)),
      prec.left(PREC.COMPARISON, seq($.expression, choice('==', '!=', '<', '<=', '>', '>='), $.expression)),
      prec.left(PREC.BITWISE_OR, seq($.expression, '|', $.expression)),
      prec.left(PREC.BITWISE_XOR, seq($.expression, '^', $.expression)),
      prec.left(PREC.BITWISE_AND, seq($.expression, '&', $.expression)),
      prec.right(PREC.NIL_COALESCING, seq($.expression, $.nil_coalescing_op, $.expression)),
      prec.left(PREC.SHIFT, seq($.expression, choice('<<', '>>'), $.expression)),
      prec.left(PREC.ADDITIVE, seq($.expression, choice('+', '-'), $.expression)),
      prec.left(PREC.MULTIPLICATIVE, seq($.expression, choice('*', '/', '%'), $.expression)),
    ),

    // Unary expressions
    unary_expression: $ => prec.right(PREC.UNARY, seq(
      choice('!', '-', '*'),  // * is dereference operator
      $.expression,
    )),

    // Casting expressions - use high precedence to ensure type is fully consumed
    // POSTFIX + 1 ensures cast binds tighter than member access
    casting_expression: $ => prec.right(PREC.POSTFIX + 1, seq(
      $.expression,
      choice('as', 'as?', 'as!'),
      $.type,
    )),

    // Create expression
    create_expression: $ => prec.right(PREC.UNARY, seq(
      'create',
      $.expression,
    )),

    // Destroy expression
    destroy_expression: $ => prec.right(PREC.UNARY, seq(
      'destroy',
      $.expression,
    )),

    // Reference expression
    reference_expression: $ => prec.right(PREC.UNARY, seq(
      '&',
      $.expression,
      optional(seq('as', $.type)),
    )),

    // Force unwrap - uses external scanner to require ! immediately after expression (no whitespace)
    // This prevents "expr\n!other" from being parsed as force unwrap on expr
    force_expression: $ => prec.left(PREC.POSTFIX, seq(
      $.expression,
      $.force_unwrap,
    )),

    // Attach expression
    attach_expression: $ => prec.right(PREC.UNARY, seq(
      'attach',
      $.expression,
      'to',
      $.expression,
    )),

    // Member access
    member_expression: $ => prec.left(PREC.POSTFIX, seq(
      $.expression,
      '.',
      $.identifier,
    )),

    // Optional member access
    optional_member_expression: $ => prec.left(PREC.POSTFIX, seq(
      $.expression,
      '?.',
      $.identifier,
    )),

    // Index access
    index_expression: $ => prec.left(PREC.POSTFIX, seq(
      $.expression,
      '[',
      $.expression,
      ']',
    )),

    // Function invocation
    invocation_expression: $ => prec.dynamic(10, prec.left(PREC.POSTFIX, seq(
      $.expression,
      optional($.type_arguments),
      $.argument_list,
    ))),

    type_arguments: $ => prec(PREC.POSTFIX + 1, seq(
      '<',
      optional(commaSep1($.type)),  // allow empty type arguments like foo<>()
      '>',
    )),

    argument_list: $ => seq(
      '(',
      optional(seq(commaSep1($.argument), optional(','))),  // allow trailing comma
      ')',
    ),

    argument: $ => seq(
      optional(seq(choice($.argument_label, $.identifier), ':')),
      $.expression,
    ),

    // Move expressions
    move_expression: $ => prec.right(seq(
      '<-',
      $.expression,
    )),

    force_move_expression: $ => prec.right(seq(
      '<-!',
      $.expression,
    )),

    // Function expression
    function_expression: $ => seq(
      optional($.view_modifier),
      'fun',
      optional($.type_parameters),
      $.parameter_list,
      optional($.type_annotation),
      $.function_block,
    ),

    // Path expression
    path_expression: $ => seq(
      '/',
      $.identifier,
      '/',
      $.identifier,
    ),

    // ==================== LITERALS/EXPRESSIONS ====================
    literal: $ => choice(
      $.nil_expression,
      $.bool_expression,
      $.integer_expression,
      $.fixed_point_expression,
      $.string_expression,
      $.array_expression,
      $.dictionary_expression,
    ),

    nil_expression: $ => 'nil',

    bool_expression: $ => choice('true', 'false'),

    integer_expression: $ => choice(
      $.decimal_literal,
      $.binary_literal,
      $.octal_literal,
      $.hex_literal,
    ),

    decimal_literal: $ => /[0-9][0-9_]*/,
    binary_literal: $ => /0b[01][01_]*/,
    octal_literal: $ => /0o[0-7][0-7_]*/,
    hex_literal: $ => /0x[0-9a-fA-F][0-9a-fA-F_]*/,

    fixed_point_expression: $ => /[0-9][0-9_]*\.[0-9][0-9_]*/,

    string_expression: $ => seq(
      '"',
      repeat(choice(
        $.string_content,
        $.escape_sequence,
        $.string_interpolation,
      )),
      '"',
    ),

    string_content: $ => token.immediate(prec(1, /[^"\\]+/)),

    escape_sequence: $ => token.immediate(seq(
      '\\',
      choice(
        /[0\\tnr"']/,
        /u\{[0-9a-fA-F]+\}/,
        /x[0-9a-fA-F]{2}/,
      ),
    )),

    string_interpolation: $ => seq(
      token.immediate('\\('),
      $.expression,
      ')',
    ),

    array_expression: $ => seq(
      '[',
      optional(commaSep1($.expression)),
      optional(','),
      ']',
    ),

    dictionary_expression: $ => seq(
      '{',
      optional(commaSep1($.dictionary_entry)),
      optional(','),
      '}',
    ),

    dictionary_entry: $ => seq(
      $.expression,
      ':',
      $.expression,
    ),

    // ==================== IDENTIFIERS ====================
    identifier: $ => /[a-zA-Z_][a-zA-Z0-9_]*/,

    // ==================== COMMENTS ====================
    comment: $ => choice(
      $.line_comment,
      $.block_comment,
    ),

    line_comment: $ => token(seq('//', /.*/)),

    block_comment: $ => token(seq(
      '/*',
      /[^*]*\*+([^/*][^*]*\*+)*/,
      '/',
    )),
  },
});

/**
 * Creates a comma-separated list with at least one element
 * @param {Rule} rule
 * @returns {SeqRule}
 */
function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)));
}

/**
 * Creates an optional comma-separated list
 * @param {Rule} rule
 * @returns {ChoiceRule}
 */
function commaSep(rule) {
  return optional(commaSep1(rule));
}
