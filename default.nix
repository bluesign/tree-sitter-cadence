{ lib
, stdenv
, tree-sitter
, nodejs
}:

stdenv.mkDerivation {
  pname = "tree-sitter-cadence";
  version = "0.1.0";

  src = ./.;

  nativeBuildInputs = [ nodejs tree-sitter ];

  buildPhase = ''
    tree-sitter generate
  '';

  installPhase = ''
    mkdir -p $out/parser
    cp src/parser.c $out/parser/
    cp -r src/tree_sitter $out/parser/
    cp grammar.js $out/
    cp -r queries $out/
  '';

  meta = with lib; {
    description = "Tree-sitter grammar for Cadence";
    license = licenses.asl20;
    maintainers = [];
  };
}
