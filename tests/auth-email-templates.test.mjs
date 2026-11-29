import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

for (const [file, action, otp] of [
  ['confirm-signup', 'Confirm my email', false],
  ['reset-password', 'Reset my password', false],
  ['magic-link', 'Sign in securely', true],
]) {
  test(file + ' preserves the Supabase link and supports images-off reading', async () => {
    const source = await readFile(new URL('../supabase/templates/' + file + '.html', import.meta.url), 'utf8');
    const { document } = new JSDOM(source).window;
    const image = document.querySelector('img');
    assert.equal(image.getAttribute('src'), 'https://cleanmaapp.com/pwa/icon-192.png');
    assert.equal(image.getAttribute('alt'), 'CleanMa logo');
    image.remove();
    assert.ok([...document.querySelectorAll('p')].some(node => node.textContent.trim() === 'CleanMa'));
    const links = [...document.querySelectorAll('a')];
    assert.equal(links.length, 2);
    assert.equal(links[0].getAttribute('href'), '{{ .ConfirmationURL }}');
    assert.equal(links[0].textContent.trim(), action);
    assert.equal(links[1].getAttribute('href'), 'mailto:contact@cleanmaapp.com?subject=CleanMa%20Support');
    assert.equal(links[1].textContent.trim(), 'Contact Support');
    assert.equal(document.body.textContent.includes('{{ .Token }}'), otp);
  });
}
