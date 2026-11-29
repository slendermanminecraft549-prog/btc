import Phaser from 'phaser';

export interface DomTextFieldHandle {
  getValue: () => string;
  setValue: (v: string) => void;
  destroy: () => void;
}

// Mounts a crisp HTML input/textarea aligned to Phaser logical 800x600 coordinates
export function mountCanvasTextInput(
  scene: Phaser.Scene,
  opts: {
    x: number;
    y: number;
    width: number;
    height: number;
    multiline?: boolean;
    value?: string;
    placeholder?: string;
    readonly?: boolean;
    maxLength?: number;
    onInput?: (val: string) => void;
  },
): DomTextFieldHandle {
  const el = document.createElement(opts.multiline ? 'textarea' : 'input') as
    | HTMLInputElement
    | HTMLTextAreaElement;
  if (!opts.multiline) (el as HTMLInputElement).type = 'text';
  el.value = opts.value ?? '';
  if (opts.placeholder) el.placeholder = opts.placeholder;
  if (opts.readonly) el.readOnly = true;
  if (opts.maxLength) el.maxLength = opts.maxLength;

  el.style.position = 'fixed';
  el.style.zIndex = '9999';
  el.style.boxSizing = 'border-box';
  el.style.background = '#17110d';
  el.style.color = '#faefd8';
  el.style.border = '1.5px solid #c49c54';
  el.style.borderRadius = '4px';
  el.style.padding = '5px 8px';
  el.style.fontFamily = '"Segoe UI", Tahoma, Arial, sans-serif';
  el.style.fontSize = opts.multiline ? '11px' : '12px';
  el.style.outline = 'none';
  el.style.resize = 'none';

  const syncPosition = () => {
    const canvas = scene.game.canvas;
    if (!canvas || !el.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    const cam = scene.cameras.main;
    const worldW = cam.width / cam.zoom;
    const worldH = cam.height / cam.zoom;
    const originX = cam.worldView.x;
    const originY = cam.worldView.y;
    const scaleX = rect.width / worldW;
    const scaleY = rect.height / worldH;

    const left = rect.left + (opts.x - opts.width / 2 - originX) * scaleX;
    const top = rect.top + (opts.y - opts.height / 2 - originY) * scaleY;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.width = `${Math.max(40, Math.round(opts.width * scaleX))}px`;
    el.style.height = `${Math.max(20, Math.round(opts.height * scaleY))}px`;
  };

  document.body.appendChild(el);
  syncPosition();

  const onResize = () => syncPosition();
  const onDomInput = () => opts.onInput?.(el.value);
  window.addEventListener('resize', onResize);
  el.addEventListener('input', onDomInput);

  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    window.removeEventListener('resize', onResize);
    el.removeEventListener('input', onDomInput);
    scene.events.off('shutdown', destroy);
    scene.scale.off('resize', onResize);
    el.remove();
  };

  scene.events.once('shutdown', destroy);
  scene.scale.on('resize', onResize);

  return {
    getValue: () => el.value,
    setValue: (v: string) => {
      el.value = v;
    },
    destroy,
  };
}
