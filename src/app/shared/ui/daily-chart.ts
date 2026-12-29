import { Component, computed, DestroyRef, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { ECharts, init, use } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { DailyCount } from '../../core/api/generated';

use([LineChart, GridComponent, TooltipComponent, SVGRenderer]);

/** A data vem como YYYY-MM-DD; `new Date` a leria em UTC e mostraria o dia anterior no Brasil. */
export const shortDay = (date: string) => date.slice(0, 10).split('-').reverse().slice(0, 2).join('/');

@Component({
  selector: 'app-daily-chart',
  template: `<div #host class="w-full h-full min-h-[220px]" role="img" [attr.aria-label]="summary()"></div>`,
  host: { class: 'block h-full' },
})
export class DailyChartComponent {
  readonly points = input.required<DailyCount[]>();
  readonly label = input.required<string>();
  readonly color = input('#a855f7');
  /** Contagens do dia partem do zero, para a altura ser proporcional ao valor. */
  readonly fromZero = input(false);
  readonly summary = computed(() => `${this.label()}: ${this.points().map((point) => `${shortDay(point.date)} ${point.total}`).join(', ')}`);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private chart?: ECharts;

  constructor() {
    const resize = new ResizeObserver(() => this.chart?.resize());
    effect(() => {
      if (!this.chart) {
        this.chart = init(this.host().nativeElement);
        resize.observe(this.host().nativeElement);
      }
      this.chart.setOption({
        grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
        tooltip: { trigger: 'axis', backgroundColor: '#160d2e', borderColor: '#2d1b54', textStyle: { color: '#fff' } },
        xAxis: {
          type: 'category', boundaryGap: false, data: this.points().map((point) => shortDay(point.date)),
          axisLine: { lineStyle: { color: '#374151' } }, axisTick: { show: false }, axisLabel: { color: '#9ca3af', fontSize: 11 },
        },
        // Crescimento de membros parte de um total alto: sem `scale`, a linha ficaria achatada no topo.
        yAxis: { type: 'value', scale: !this.fromZero(), minInterval: 1, splitLine: { lineStyle: { color: '#1f2937' } }, axisLabel: { color: '#9ca3af', fontSize: 11 } },
        series: [{
          name: this.label(), type: 'line', data: this.points().map((point) => point.total), symbolSize: 8, showSymbol: this.points().length <= 31,
          lineStyle: { width: 2, color: this.color() }, itemStyle: { color: this.color() }, areaStyle: { color: this.color(), opacity: 0.1 },
        }],
      });
    });
    inject(DestroyRef).onDestroy(() => { resize.disconnect(); this.chart?.dispose(); });
  }
}
