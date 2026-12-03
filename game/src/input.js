// Keyboard and pointer input, turned into plain action objects. One-shot
// presses (submit, pass, pause) are queued and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
import { hit } from './layout.js';

export function createInput(canvas, getLayout, onAction) {
  function emit(action) {
    onAction(action);
  }

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      emit({ type: 'letter', ch: event.key.toLowerCase() });
      return;
    }
    if (event.key === 'Backspace') {
      emit({ type: 'back' });
      event.preventDefault();
    } else if (event.key === 'Escape') {
      emit({ type: 'clear' });
    } else if (event.key === 'Enter') {
      emit({ type: 'confirm' });
    } else if (event.key === 'Tab') {
      emit({ type: 'pass' });
      event.preventDefault();
    } else if (event.key === 'p' || event.key === 'P') {
      emit({ type: 'pause' });
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const found = hit(getLayout(), x, y);
    if (found === null) {
      emit({ type: 'click' });
      return;
    }
    if (found.kind === 'tile') emit({ type: 'tile', index: found.index });
    else emit({ type: found.name });
  });

  // Leaving the tab pauses a running game rather than letting the timer run
  // while the player cannot see it.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) emit({ type: 'autopause' });
  });
  window.addEventListener('blur', () => emit({ type: 'autopause' }));

  return {};
}
