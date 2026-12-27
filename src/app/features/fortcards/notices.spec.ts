import { EMPTY_NOTICE, noticeProblem } from './notices';

describe('noticeProblem', () => {
  const form = { ...EMPTY_NOTICE, title: 'Evento', body: 'Hoje às 20h' };
  const now = new Date('2026-01-10T12:00');

  it('aceita uma notificação completa', () => expect(noticeProblem(form, now)).toBeNull());
  it('exige título e mensagem', () => expect(noticeProblem({ ...form, body: '  ' }, now)).toContain('mensagem'));
  it('só aceita páginas do site ou https', () => {
    for (const link of ['/loja', 'https://t.me/fnbr']) expect(noticeProblem({ ...form, link }, now)).toBeNull();
    for (const link of ['loja', '//outro.site', 'http://a.com', 'javascript:alert(1)']) expect(noticeProblem({ ...form, link }, now)).toContain('link');
  });
  it('exige um lugar e, para uma pessoa, quem recebe', () => {
    expect(noticeProblem({ ...form, toSite: false }, now)).toContain('onde');
    expect(noticeProblem({ ...form, audience: 'user' }, now)).toContain('quem recebe');
  });
  it('só agenda para o futuro', () => {
    expect(noticeProblem({ ...form, sendAt: '2026-01-10T11:59' }, now)).toContain('futura');
    expect(noticeProblem({ ...form, sendAt: '2026-01-10T12:30' }, now)).toBeNull();
  });
});
