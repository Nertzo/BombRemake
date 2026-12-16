// Banco de Heróis em pop-up (grade de cartas + detalhes do herói escolhido).
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Banco de Heróis em pop-up (0.9.20) ----------
// Esquerda: cartas de todos os heróis do Banco (ordem pelo filtro, fixa:
// ninguém pula de lugar ao trabalhar ou descansar). Direita: detalhes do
// herói escolhido, com os botões de Melhorar, Elevação, Trabalho e Descanso.
let bankSelectedId = null;
let bankSort = 'rarity-desc';

function bankCardTile(h) {
  const pct = (100 * h.energy) / heroMaxEnergy(h);
  const step = Math.round(pct / 5) * 5; // a barra muda de 5 em 5% (menos redesenho)
  const where = whereIcon(heroWhereKind(h));
  return `<div class="inv-tile${h.id === bankSelectedId ? ' selected' : ''}" data-bank-id="${h.id}" style="--rc:${rarityColor(h.rarity)}" title="${h.name} · ${h.rarity}">
    <span class="inv-where">${where}</span>
    <span class="inv-tile-lv">Nv.${h.level}</span>
    ${rarityIcon(h.rarity, 'rarity-icon inv-tile-rarity')}
    ${heroPortrait(h)}
    <span class="inv-tile-name">${h.name}</span>
    <div class="inv-energy${pct < LOW_ENERGY_PERCENT ? ' low' : ''}"><div style="width:${step}%"></div></div>
  </div>`;
}

function bankDetail(h) {
  if (!h) return '<div class="muted">Nenhum herói no Banco.</div>';
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const whereLabel = `${whereIcon(heroWhereKind(h))} ${{ mapa: 'No mapa', casa: 'Na casa', descanso: 'Descanso' }[heroWhereKind(h)]}`;
  const abilities = [...h.abilities];
  const st = (k) => `<span class="stat-pair">${statIcon(k)} ${statText(h, k)}</span>`;
  return `
    <button class="secondary bd-back" type="button">← Voltar para os heróis</button>
    <div class="bd-head">
      ${heroPortrait(h)}
      <div>
        <div class="bd-name">${h.name}</div>
        <div class="bd-rarity" style="color:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</div>
        <div><span class="badge">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span> ${starsBadge(h)}</div>
        <div class="muted">${whereLabel}</div>
      </div>
    </div>
    <div class="bd-box"><div class="bd-title">Atributos</div>
      <div class="bd-stats">${st('poder')}${st('velocidade')}${st('estamina')}
        <span class="stat-pair">${statIcon('bombas')} ${heroBombCount(h)}</span>
        <span class="stat-pair">${statIcon('distancia')} ${heroBombRange(h)}</span></div></div>
    <div class="bd-box"><div class="bd-title">Habilidades (${abilities.length})</div>
      <div class="bank-abilities">${abilities.length
        ? abilities.map((a) => `<span class="ab-item stat-tip" data-tip="${a}" data-desc="${ABILITY_DESCRIPTIONS[a] || ''}">${abilityIcon(a)}<span>${a}</span></span>`).join('')
        : '<span class="muted">Sem habilidades</span>'}</div></div>
    <div class="bd-box"><div class="hero-actions">${heroTabActions(h).map((a) =>
      `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div></div>
    <div class="bd-box bd-energy">
      <div><span class="ico-battery"></span>Bateria <b>${fmt(h.energy)}/${fmt(maxEnergy)}</b> · Bombas ${heroBombCount(h) - h.activeBombs}/${heroBombCount(h)}</div>
      <div class="bar energy ${energyPct < LOW_ENERGY_PERCENT ? 'low' : ''}"><div style="width:${energyPct}%"></div></div>
      <div class="muted">${heroStatus(h)}</div>
    </div>`;
}

function renderBankPopup() {
  if (typeof CARD_SORTS === 'undefined') return; // card-picker.js ainda carregando
  const sel = $('bank-sort');
  if (!sel.options.length) {
    sel.innerHTML = CARD_SORTS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    sel.value = bankSort;
  }
  const list = sortHeroes(game.heroes, bankSort);
  if (!list.some((h) => h.id === bankSelectedId)) bankSelectedId = list[0] ? list[0].id : null;
  const free = HERO_LIMIT - list.length;
  setHTML('all-heroes', list.map(bankCardTile).join('')
    + '<div class="inv-free small">Vaga livre</div>'.repeat(Math.max(0, free)));
  setHTML('bank-detail', bankDetail(list.find((h) => h.id === bankSelectedId)));
}

$('bank-sort').addEventListener('change', (e) => { bankSort = e.target.value; renderPanels(); });

function bankOrder(list) {
  return [...list].sort((a, b) => Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity) || a.id - b.id);
}

function bankRow(h) {
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const lowEnergy = energyPct < LOW_ENERGY_PERCENT;
  const where = h.location === HeroLocation.MAPA ? 'work' : h.location === HeroLocation.CASA ? 'house' : 'rest';
  const whereLabel = `${whereIcon(heroWhereKind(h))} ${{ work: 'No mapa', house: 'Na casa', rest: 'Descanso' }[where]}`;
  const abilities = [...h.abilities];
  return `
    <div class="bank-row${h.id === selectedId ? ' selected' : ''}" data-id="${h.id}" style="--rc:${rarityColor(h.rarity)}">
      <div class="bank-card">${heroCardTile(h, { cls: 'small' })}</div>
      <div class="bank-info">
        <div class="bank-title">
          <b>${h.name}</b>
          <span class="rarity-tag">${rarityIcon(h.rarity)}${h.rarity}</span>
          <span class="badge" title="Nível máximo: ${heroMaxLevel(h)}">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span>
          ${starsBadge(h)}
          <span class="where ${where}">${whereLabel}</span>
        </div>
        <div class="stats">${statsLine(h)}</div>
        <div class="bank-abilities">${abilities.length
          ? abilities.map((a) => `<span class="ab-item stat-tip" data-tip="${a}" data-desc="${ABILITY_DESCRIPTIONS[a] || ''}">${abilityIcon(a)}<span>${a}</span></span>`).join('')
          : '<span class="muted">Sem habilidades</span>'}</div>
        <div class="hero-actions">${heroTabActions(h).map((a) =>
          `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div>
        <div class="bank-energy">
          <div class="stats"><span class="ico-battery"></span>Bateria ${fmt(h.energy)}/${maxEnergy} · Bombas ${heroBombCount(h) - h.activeBombs}/${heroBombCount(h)} · <span class="muted">${heroStatus(h)}</span></div>
          <div class="bar energy ${lowEnergy ? 'low' : ''}" title="Energia ${fmt(h.energy)}/${maxEnergy}"><div style="width:${energyPct}%"></div></div>
        </div>
      </div>
    </div>`;
}

// Só troca o HTML quando o conteúdo mudou (evita recriar botões à toa).
// 1.0.8: o último HTML fica numa propriedade JS do elemento (antes ia para o
// atributo data-html: com centenas de cartas eram centenas de KB gravados no DOM).
function setHTML(id, html) {
  const el = $(id);
  if (el.lastHTML !== html) {
    el.innerHTML = html;
    el.lastHTML = html;
  }
}
