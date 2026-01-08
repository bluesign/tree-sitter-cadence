# tree-sitter-cadence

Tree-sitter grammar for the [Cadence](https://cadence-lang.org/) programming language.

Cadence is a resource-oriented programming language designed for smart contracts on the Flow blockchain.

## Features

- Full support for Cadence syntax including:
  - Declarations: functions, variables, structs, resources, contracts, interfaces, enums
  - Statements: if/else, switch, while, for-in, return, break, continue
  - Expressions: arithmetic, comparison, logical, member access, function calls
  - Types: nominal, optional, array, dictionary, function, reference, intersection
  - Resource management: create, destroy, move (`<-`)
  - Access control: pub, priv, access modifiers with entitlements
  - Transactions: prepare, execute phases
  - Attachments and entitlements

## Installation

### npm

```bash
npm install tree-sitter-cadence
```

### Cargo

Add to your `Cargo.toml`:

```toml
[dependencies]
tree-sitter-cadence = "0.1.0"
```

## Usage

### Node.js

```javascript
const Parser = require('tree-sitter');
const Cadence = require('tree-sitter-cadence');

const parser = new Parser();
parser.setLanguage(Cadence);

const sourceCode = `
access(all) fun main(): Int {
    return 42
}
`;

const tree = parser.parse(sourceCode);
console.log(tree.rootNode.toString());
```

### Rust

```rust
use tree_sitter::Parser;

fn main() {
    let code = r#"
        access(all) fun main(): Int {
            return 42
        }
    "#;

    let mut parser = Parser::new();
    parser.set_language(&tree_sitter_cadence::language())
        .expect("Error loading Cadence grammar");

    let tree = parser.parse(code, None).unwrap();
    println!("{}", tree.root_node().to_sexp());
}
```

## Development

### Generate parser

```bash
npm run generate
```

### Run tests

```bash
npm test
```

### Build WebAssembly

```bash
npm run build-wasm
```

### Interactive playground

```bash
npm start
```

## Grammar Overview

### Declarations

- `function_declaration` - Function definitions
- `variable_declaration` - Variable (`var`) and constant (`let`) declarations
- `composite_declaration` - Structs, resources, contracts, enums
- `interface_declaration` - Struct, resource, and contract interfaces
- `transaction_declaration` - Transaction definitions
- `attachment_declaration` - Attachment definitions
- `entitlement_declaration` - Entitlement definitions
- `import_declaration` - Import statements

### Statements

- `if_statement` - Conditional statements with optional binding
- `while_statement` - While loops
- `for_statement` - For-in loops
- `switch_statement` - Switch statements with cases
- `return_statement` - Return statements
- `assignment_statement` - Assignment operations
- `swap_statement` - Resource swaps (`<->`)
- `emit_statement` - Event emission

### Expressions

- `binary_expression` - Binary operations (+, -, *, /, etc.)
- `unary_expression` - Unary operations (!, -)
- `cast_expression` - Type casting (as, as?, as!)
- `member_expression` - Member access (.)
- `index_expression` - Index access ([])
- `invocation_expression` - Function calls
- `create_expression` - Resource creation
- `destroy_expression` - Resource destruction
- `conditional_expression` - Ternary operator (?:)

### Types

- `nominal_type` - Named types with optional resource annotation (@)
- `optional_type` - Optional types (Type?)
- `array_type` - Array types ([Type])
- `dictionary_type` - Dictionary types ({K: V})
- `function_type` - Function types
- `reference_type` - Reference types (&Type, auth(E) &Type)
- `intersection_type` - Intersection types ({Interface})
- `instantiation_type` - Generic type instantiation (Type<T>)

## License

Apache-2.0
