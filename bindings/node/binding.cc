#include <napi.h>

typedef struct TSLanguage TSLanguage;

extern "C" TSLanguage *tree_sitter_cadence();

// "tree-sitter", "currentVersion" hance https://github.com/nicolo-ribaudo/tree-sitter/tree/nicolo/v0.25-fix
// Must be same as tree-sitter-cli version
#define TREE_SITTER_NODE_ABI_VERSION 14

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports["name"] = Napi::String::New(env, "cadence");
  auto language = Napi::External<TSLanguage>::New(env, tree_sitter_cadence());
  exports["language"] = language;
  return exports;
}

NODE_API_MODULE(tree_sitter_cadence_binding, Init)
