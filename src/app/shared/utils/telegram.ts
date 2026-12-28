export interface TemplateVariable { name: string; description: string; sample: string }
export interface TemplatePreview { html: string; buttons: { text: string; url: string }[] }

/** Imita o que o bot faz com o texto: troca as variáveis e tira os botões de dentro dele. */
export function previewTemplate(text: string, variables: TemplateVariable[]): TemplatePreview {
  const samples = new Map(variables.map(({ name, sample }) => [name, sample]));
  const buttons: TemplatePreview['buttons'] = [];
  const html = text
    .replace(/{{button:([^|}]+)\|([^}]+)}}/g, (_, label: string, url: string) => { buttons.push({ text: label.trim(), url: url.trim() }); return ''; })
    .replace(/{{(\w+|%)}}/g, (tag, name: string) => samples.get(name) ?? tag)
    // Uma variável vazia não deixa um buraco no meio da mensagem.
    .replace(/\n{3,}/g, '\n\n').trim().replace(/\n/g, '<br>');
  return { html, buttons };
}

export const isHttpUrl = (url: string) => /^https?:\/\/[^\s}|]+$/i.test(url) || /^tg:\/\/[^\s}|]+$/i.test(url);
export const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
