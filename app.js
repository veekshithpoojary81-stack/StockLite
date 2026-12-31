import { validate } from './validate.js';

const get = id => document.getElementById(id);
const form = document.querySelector('form');
const quantity = get('quantity');
const status = get('status');
const list = document.querySelector('ul');

function showErrors(errors) {
  for (const field of ['name', 'quantity']) {
    get(field).setAttribute('aria-invalid', Boolean(errors[field]));
    get(field + '-error').textContent = errors[field] || '';
  }
  const first = Object.keys(errors)[0];
  if (first) get(first).focus();
}

function readQuantity() {
  const value = quantity.value.trim();
  return /^[0-9]+$/.test(value) ? Number(value) : NaN;
}

form.oninput = event => {
  status.textContent = '';
  get(event.target.id + '-error').textContent = '';
  event.target.removeAttribute('aria-invalid');
};

function adjust(delta) {
  const value = readQuantity() + delta;
  quantity.value = Number.isSafeInteger(value) ? Math.max(1, value) : 1;
  quantity.dispatchEvent(new Event('input', { bubbles: true }));
}
get('minus').onclick = () => adjust(-1);
get('plus').onclick = () => adjust(1);

let latest = 0;
async function refresh() {
  const request = ++latest;
  try {
    const response = await fetch('/api/items');
    if (!response.ok) throw new Error();
    const items = await response.json();
    if (request !== latest) return;
    list.replaceChildren();
    get('empty').textContent = items.length ? '' : 'Your first item will appear here.';
    for (const item of items) {
      const row = document.createElement('li');
      const count = document.createElement('strong');
      count.textContent = item.quantity.toLocaleString();
      row.append(item.name, count);
      list.append(row);
    }
  } catch {
    if (request === latest) get('empty').textContent = 'Could not refresh recent entries.';
  }
}
refresh();

form.onsubmit = async event => {
  event.preventDefault();
  if (get('save').disabled) return;
  const item = { name: get('name').value.trim(), quantity: readQuantity() };
  status.textContent = '';
  const errors = validate(item);
  showErrors(errors);
  if (Object.keys(errors).length) return;

  for (const control of form.elements) control.disabled = true;
  get('save').textContent = 'Saving…';
  status.className = 'error';
  try {
    const response = await fetch('/api/items', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item)
    });
    const result = await response.json();
    if (result.errors) return showErrors(result.errors);
    if (!response.ok) {
      status.textContent = result.error;
      return;
    }
    form.reset();
    status.className = '';
    status.textContent = 'Added ' + result.name + ' × ' + result.quantity + '.';
    refresh();
  } catch {
    status.textContent = 'Save unconfirmed. Check recent entries before retrying.';
  } finally {
    for (const control of form.elements) control.disabled = false;
    get('save').textContent = 'Add item';
  }
};
