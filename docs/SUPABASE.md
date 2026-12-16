# Login e save na nuvem com Supabase (1.0.10)

O jogo continua no Netlify. O Supabase guarda as contas (e-mail e senha) e o
save de cada jogador. Plano grátis.

## 1. Criar o projeto
1. Entre em https://supabase.com e crie uma conta (pode ser com o GitHub).
2. **New project** → escolha um nome (ex.: `bomber-idle`), uma senha do banco
   (guarde, mas não precisa me passar) e a região mais perto (ex.: São Paulo).

## 2. Criar a tabela do save
1. No menu do projeto: **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `docs/supabase.sql` e clique em **Run**.
   (Cria a tabela `saves` e as regras: cada jogador só lê e grava o próprio save.)

## 3. Endereço do site (para os links de e-mail)
**Authentication** → **URL Configuration**:
- **Site URL**: o endereço do jogo no Netlify (ex.: `https://bomber-idle.netlify.app`).
- **Redirect URLs**: adicione o mesmo endereço (e `http://localhost:5173` se for testar no PC).

## 4. Login por e-mail e senha
**Authentication** → **Sign In / Providers** → **Email**: deixe ligado.
- "Confirm email" ligado = o jogador precisa clicar no link do e-mail antes do
  primeiro login (mais seguro). Desligado = entra direto ao criar a conta.

## 5. Passar os dados para o jogo
**Project Settings** → **API** (ou o botão **Connect**):
- **Project URL** (ex.: `https://abcdefghijk.supabase.co`)
- **anon / publishable key** (chave pública)

Coloque os dois em `src/ui/cloud-config.js` (ou me envie que eu coloco).
**Nunca** use a chave `service_role` / `secret` no site.

## Como funciona no jogo
- Configurações → **Conta (save na nuvem)**: Entrar, Criar conta, Esqueci a senha, Sair.
- Logado, o save sobe a cada 3 minutos e ao sair da aba. Ao abrir o jogo (ou entrar
  em outro aparelho), se a nuvem tiver um save mais novo, ele é baixado.
- Se os dois aparelhos jogaram, o jogo pergunta qual save fica.
- Sem conta, nada muda: o save fica só no aparelho.
