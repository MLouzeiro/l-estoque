// Bipe curto (Web Audio) para avisar o caixa sem precisar de arquivo de som.
export function tocarAlertaCaixa() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.25, 0.5].forEach((inicio) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      ganho.gain.setValueAtTime(0.25, ctx.currentTime + inicio);
      ganho.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inicio + 0.2);
      osc.connect(ganho).connect(ctx.destination);
      osc.start(ctx.currentTime + inicio);
      osc.stop(ctx.currentTime + inicio + 0.2);
    });
    setTimeout(() => ctx.close?.(), 1200);
  } catch {
    // navegador bloqueou o som; o aviso visual continua
  }
}
