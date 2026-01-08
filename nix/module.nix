# NixOS module for tree-sitter-cadence
#
# Usage in your NixOS configuration:
#   imports = [ /path/to/tree-sitter-cadence/nix/module.nix ];
#   programs.tree-sitter-cadence.enable = true;
#
# Or with flakes:
#   imports = [ tree-sitter-cadence.nixosModules.default ];

{ config, lib, pkgs, ... }:

let
  cfg = config.programs.tree-sitter-cadence;

  tree-sitter-cadence-grammar = pkgs.stdenv.mkDerivation {
    pname = "tree-sitter-cadence";
    version = "0.1.0";

    src = ./..;

    nativeBuildInputs = with pkgs; [ nodejs tree-sitter ];

    buildPhase = ''
      # Generate if parser.c doesn't exist
      if [ ! -f src/parser.c ]; then
        tree-sitter generate
      fi
    '';

    installPhase = ''
      mkdir -p $out/{parser,queries}

      # Install parser
      cp src/parser.c $out/parser/
      if [ -d src/tree_sitter ]; then
        cp -r src/tree_sitter $out/parser/
      fi

      # Install queries
      cp queries/*.scm $out/queries/

      # Install grammar.js for reference
      cp grammar.js $out/
    '';

    meta = with lib; {
      description = "Tree-sitter grammar for Cadence programming language";
      homepage = "https://github.com/onflow/cadence";
      license = licenses.asl20;
      platforms = platforms.all;
    };
  };

  # Neovim plugin that sets up cadence support
  nvim-cadence = pkgs.vimUtils.buildVimPlugin {
    pname = "nvim-cadence";
    version = "0.1.0";
    src = pkgs.writeTextDir "dummy" "";

    postInstall = ''
      mkdir -p $out/ftdetect
      mkdir -p $out/queries/cadence
      mkdir -p $out/lua/cadence

      # Filetype detection
      cat > $out/ftdetect/cadence.lua << 'EOF'
vim.filetype.add({
  extension = {
    cdc = "cadence",
  },
})
EOF

      # Copy queries
      cp ${tree-sitter-cadence-grammar}/queries/*.scm $out/queries/cadence/

      # Setup module
      cat > $out/lua/cadence/init.lua << 'EOF'
local M = {}

function M.setup()
  local ok, parsers = pcall(require, "nvim-treesitter.parsers")
  if not ok then
    vim.notify("nvim-treesitter not found, cadence treesitter support disabled", vim.log.levels.WARN)
    return
  end

  local parser_config = parsers.get_parser_configs()

  parser_config.cadence = {
    install_info = {
      url = "${tree-sitter-cadence-grammar}",
      files = { "parser/parser.c" },
      generate_requires_npm = false,
      requires_generate_from_grammar = false,
    },
    filetype = "cadence",
    maintainers = { "@onflow" },
  }
end

return M
EOF

      # Plugin setup
      cat > $out/plugin/cadence.lua << 'EOF'
require("cadence").setup()
EOF
    '';
  };

in {
  options.programs.tree-sitter-cadence = {
    enable = lib.mkEnableOption "tree-sitter grammar for Cadence";

    enableNeovimIntegration = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Whether to configure Neovim with Cadence support";
    };
  };

  config = lib.mkIf cfg.enable {
    environment.systemPackages = [ tree-sitter-cadence-grammar ];

    # Make the grammar available system-wide
    environment.variables.TREE_SITTER_CADENCE_PATH = "${tree-sitter-cadence-grammar}";
  };

  # Export for use in other modules
  options.programs.tree-sitter-cadence.package = lib.mkOption {
    type = lib.types.package;
    default = tree-sitter-cadence-grammar;
    readOnly = true;
    description = "The tree-sitter-cadence package";
  };

  options.programs.tree-sitter-cadence.neovimPlugin = lib.mkOption {
    type = lib.types.package;
    default = nvim-cadence;
    readOnly = true;
    description = "Neovim plugin for Cadence support";
  };
}
