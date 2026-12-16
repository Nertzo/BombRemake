// Login e save na nuvem (1.0.10): dados do projeto no Supabase.
// Painel do Supabase -> Project Settings -> API (ou "Connect"):
//   url:     Project URL (ex.: https://abcdefghijk.supabase.co)
//   anonKey: chave pública "anon" / "publishable". NUNCA a "service_role" / "secret".
// A chave pública é feita para ficar no site: as regras do banco
// (docs/supabase.sql) só deixam cada jogador ler e gravar o próprio save.
// Vazio = sem login (o jogo salva só no aparelho, como antes).
const CLOUD_CONFIG = window.CLOUD_CONFIG_OVERRIDE || {
  url: 'https://euylwjzdapvzyyqrxkxw.supabase.co',
  anonKey: 'sb_publishable_vqKFtyYqB9ivier6l6Cntg_PIrpJRae',
};
