import { Injectable, signal } from '@angular/core';

const FONT = '600 14px Poppins';

/** Mede os nomes dos links com a letra do site, para saber quais cabem no cabeçalho dele. */
@Injectable({ providedIn: 'root' })
export class LinkRuler {
  private readonly context = document.createElement('canvas').getContext('2d');
  /** A medida muda quando a letra termina de carregar. */
  private readonly isReady = signal(false);

  constructor() { void document.fonts?.load(FONT).then(() => this.isReady.set(true)); }

  widths(labels: string[]): number[] {
    this.isReady();
    return labels.map((label) => {
      if (!this.context) return label.length * 9;
      this.context.font = `${FONT}, sans-serif`;
      return Math.ceil(this.context.measureText(label).width);
    });
  }
}
