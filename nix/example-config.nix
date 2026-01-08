# Example NixOS/Home Manager configurations for tree-sitter-cadence
#
# Choose the setup that matches your configuration style.

# ============================================================================
# OPTION 1: Flake-based NixOS configuration
# ============================================================================
#
# In your flake.nix inputs:
#
#   inputs = {
#     nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
#     home-manager.url = "github:nix-community/home-manager";
#     tree-sitter-cadence.url = "path:/home/bluesign/src/cadence/tree-sitter-cadence";
#     # Or from git: tree-sitter-cadence.url = "github:onflow/cadence?dir=tree-sitter-cadence";
#   };
#
# In your NixOS configuration:
#
#   { inputs, ... }: {
#     imports = [ inputs.tree-sitter-cadence.nixosModules.default ];
#     programs.tree-sitter-cadence.enable = true;
#   }

# ============================================================================
# OPTION 2: Home Manager with flakes (recommended for Neovim users)
# ============================================================================
#
# In your home.nix:

{ config, pkgs, inputs, ... }:

let
  # If using flakes, this comes from inputs
  # tree-sitter-cadence = inputs.tree-sitter-cadence;

  # If not using flakes, build it directly:
  tree-sitter-cadence = pkgs.stdenv.mkDerivation {
    pname = "tree-sitter-cadence";
    version = "0.1.0";
    src = /home/bluesign/src/cadence/tree-sitter-cadence;
    nativeBuildInputs = with pkgs; [ nodejs tree-sitter ];
    buildPhase = ''
      if [ ! -f src/parser.c ]; then
        tree-sitter generate
      fi
    '';
    installPhase = ''
      mkdir -p $out/{parser,queries}
      cp src/parser.c $out/parser/
      cp -r src/tree_sitter $out/parser/ 2>/dev/null || true
      cp queries/*.scm $out/queries/
      cp grammar.js $out/
    '';
  };

in {
  # Enable Neovim with tree-sitter
  programs.neovim = {
    enable = true;
    viAlias = true;
    vimAlias = true;

    plugins = with pkgs.vimPlugins; [
      # nvim-treesitter with additional grammars
      {
        plugin = nvim-treesitter.withPlugins (p: [
          p.c
          p.lua
          p.vim
          p.vimdoc
          p.query
          p.markdown
          p.go
          # Add more as needed
        ]);
        type = "lua";
        config = ''
          require('nvim-treesitter.configs').setup {
            highlight = {
              enable = true,
              additional_vim_regex_highlighting = false,
            },
            indent = { enable = true },
          }

          -- Register Cadence parser
          local parser_config = require("nvim-treesitter.parsers").get_parser_configs()
          parser_config.cadence = {
            install_info = {
              url = "${tree-sitter-cadence}",
              files = { "parser/parser.c" },
              generate_requires_npm = false,
              requires_generate_from_grammar = false,
            },
            filetype = "cadence",
          }
        '';
      }

      # Other useful plugins
      plenary-nvim
      telescope-nvim
    ];

    extraLuaConfig = ''
      -- Filetype detection for Cadence
      vim.filetype.add({
        extension = {
          cdc = "cadence",
        },
      })
    '';
  };

  # Install query files for syntax highlighting
  xdg.configFile = {
    "nvim/queries/cadence/highlights.scm".source =
      "${tree-sitter-cadence}/queries/highlights.scm";
    "nvim/queries/cadence/locals.scm".source =
      "${tree-sitter-cadence}/queries/locals.scm";
  };

  # Optional: Add tree-sitter-cadence to PATH
  home.packages = [ tree-sitter-cadence ];
}

# ============================================================================
# OPTION 3: Standalone Neovim config (non-Nix managed)
# ============================================================================
#
# If your Neovim isn't managed by Nix, just install the grammar and queries:
#
#   home.packages = [ tree-sitter-cadence ];
#
#   xdg.configFile = {
#     "nvim/queries/cadence/highlights.scm".source = ...;
#     "nvim/queries/cadence/locals.scm".source = ...;
#     "nvim/ftdetect/cadence.lua".text = ''
#       vim.filetype.add({ extension = { cdc = "cadence" } })
#     '';
#   };
#
# Then in your Neovim Lua config, add:
#
#   local parser_config = require("nvim-treesitter.parsers").get_parser_configs()
#   parser_config.cadence = {
#     install_info = {
#       url = vim.fn.expand("$TREE_SITTER_CADENCE_PATH"),  -- Set by NixOS module
#       files = { "parser/parser.c" },
#     },
#     filetype = "cadence",
#   }
#
# And run :TSInstall cadence in Neovim.

# ============================================================================
# OPTION 4: Minimal - just install the parser binary
# ============================================================================
#
# { pkgs, ... }: {
#   home.packages = [
#     (pkgs.callPackage /home/bluesign/src/cadence/tree-sitter-cadence/default.nix {})
#   ];
# }
