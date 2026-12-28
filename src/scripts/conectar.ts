/**
 * Copy buttons for the AI connection page. The page works without JavaScript:
 * every prompt and address is visible and selectable; the script only reveals
 * the buttons and copies their target text.
 */

const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-copy]')];

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the selection fallback
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

for (const button of buttons) {
  button.hidden = false;
  const original = button.textContent?.trim() || 'Copiar';
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copy || '');
    if (!target) return;
    const text = target.innerText;
    const copied = await copyText(text);
    button.textContent = copied ? 'Copiado' : 'Seleccioná y copiá';
    button.dataset.copied = copied ? 'true' : 'false';
    window.setTimeout(() => {
      button.textContent = original;
      delete button.dataset.copied;
    }, 1800);
  });
}
