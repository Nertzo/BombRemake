// Partida do jogo: roda por último, depois de todos os outros scripts (pop-ups iniciais e o primeiro quadro).
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// Compra que passou do limite e ficou sem escolha (ex.: a página foi fechada).
if (game.pendingPurchase) openOverflow();

// 1.0.11: depois da tela de conta (se ela estiver aberta). Se o login baixar o
// save da nuvem, a página recarrega antes disso.
whenAuthDone(() => {
  if (starterHero) {
    showHeroPopup(starterHero, 'Seu primeiro herói!', 'Presente de boas-vindas. Ele já está no mapa trabalhando.');
  } else {
    const away = offlineSecondsFor(game);
    if (away > 0) runOfflineProgress(away);
  }
});
requestAnimationFrame(frame);
