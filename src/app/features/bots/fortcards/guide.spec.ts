import { guideError, newSection, withValues } from './guide';

const section = { id: 'extra-1', isVisible: true, heading: 'Dica', text: '', items: [] };
const page = (changes: object) => ({ heading: 'Como jogar', text: '', sections: [{ ...section, ...changes }] });
const item = { title: 'Loja', text: '', command: '', link: '', imageUrl: null };

describe('guide', () => {
  it('points out what the API would refuse', () => {
    expect(guideError(page({ items: [{ ...item, link: '/loja' }], text: '{{copies}}' }), ['copies'])).toBeNull();
    expect(guideError({ ...page({}), heading: ' ' }, [])).toContain('título da página');
    expect(guideError(page({ heading: '' }), [])).toContain('título');
    expect(guideError(page({ items: [{ ...item, title: '' }] }), [])).toContain('Dica');
    expect(guideError(page({ items: [{ ...item, link: 'javascript:alert(1)' }] }), [])).toContain('link');
    expect(guideError(page({ text: 'São {{copias}}' }), ['copies'])).toContain('{{copias}}');
  });
  it('never repeats the address of a section', () => expect(newSection([section]).id).toBe('extra-2'));
  it('shows the values of now', () => expect(withValues('{{copies}} de {{x}}', [{ tag: 'copies', value: '4' }])).toBe('4 de {{x}}'));
});
