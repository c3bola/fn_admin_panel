import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { errorMessage } from './feedback';
import { assetUrl, avatarUrl, parseMoney, relativeTime } from './format';
import { escapeHtml, isHttpUrl, previewTemplate } from './telegram';

describe('format', () => {
  it('reads money the way it is typed in Brazil', () => {
    expect(['38,50', 'R$ 1.234,56', '1.500', '38.5', '40', 12].map(parseMoney)).toEqual([38.5, 1234.56, 1500, 38.5, 40, 12]);
    expect(['', 'abc', '1,234', '-5', null, undefined, NaN].map(parseMoney)).toEqual(Array(7).fill(null));
  });

  it('points uploads to the API and leaves other addresses alone', () => {
    expect(assetUrl('/uploads/a.png')).toBe(`${new URL(environment.apiUrl).origin}/uploads/a.png`);
    expect(assetUrl('https://site/a.png')).toBe('https://site/a.png');
    expect(assetUrl(null, 'padrao.png')).toBe('padrao.png');
  });

  it('draws initials locally and never lets a name become markup', () => {
    expect(decodeURIComponent(avatarUrl({ name: 'Ana Maria Souza' }))).toContain('>AS</text>');
    expect(decodeURIComponent(avatarUrl({ name: '<b> "x' }))).toContain('>?</text>');
  });

  it('describes recent dates', () => {
    const now = Date.parse('2026-01-10T12:00:00Z');
    expect(['2026-01-10T11:59:50Z', '2026-01-10T11:20:00Z', '2026-01-10T07:00:00Z', '2026-01-08T12:00:00Z', null].map((date) => relativeTime(date, now)))
      .toEqual(['agora', 'há 40 min', 'há 5 h', 'há 2 d', '—']);
  });
});

describe('telegram preview', () => {
  it('replaces known variables and takes the buttons out of the text', () => {
    const preview = previewTemplate('Oi {{nome}} {{outra}}\nfim{{button:Regras | https://t.me/x}}', [{ name: 'nome', description: '', sample: 'Ana' }]);
    expect(preview).toEqual({ html: 'Oi Ana {{outra}}<br>fim', buttons: [{ text: 'Regras', url: 'https://t.me/x' }] });
  });

  it('accepts only links that Telegram opens', () => {
    expect(['https://a.com', 'tg://user?id=1', 'javascript:alert(1)', 'a.com', 'https://a b'].map(isHttpUrl)).toEqual([true, true, false, false, false]);
    expect(escapeHtml('<a href="x">&')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;');
  });
});

describe('errorMessage', () => {
  it('shows what the API explained and hides everything else', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 409, error: { message: 'Já existe.' } }))).toBe('Já existe.');
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toBe('Sem conexão com a API.');
    expect(errorMessage(new HttpErrorResponse({ status: 502, error: '<html>' }))).toBe('A API não conseguiu concluir a operação.');
    expect(errorMessage(new Error('x'))).toBe('Ocorreu um erro inesperado.');
  });
});
