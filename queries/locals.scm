; Scopes
(function_declaration) @local.scope
(function_expression) @local.scope
(init_declaration) @local.scope
(block) @local.scope
(if_statement) @local.scope
(while_statement) @local.scope
(for_statement) @local.scope
(switch_case) @local.scope
(default_case) @local.scope

; Definitions
(variable_declaration
  (identifier) @local.definition)

(parameter
  (identifier) @local.definition)

(for_statement
  (identifier) @local.definition)

; References
(identifier) @local.reference
