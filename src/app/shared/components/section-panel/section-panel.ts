import { Component, input } from '@angular/core';

@Component({
  selector: 'app-section-panel',
  standalone: true,
  template: `
    <section class="panel">
      @if (eyebrow()) { <p class="eyebrow">{{ eyebrow() }}</p> }
      <h2>{{ title() }}</h2>
      <ng-content />
    </section>
  `,
  styles: `
    .panel { background: var(--surface-raised); border: 1px solid var(--line); padding: 1.4rem; height: 100%; }
    .eyebrow { color: var(--bronze); font-size: .66rem; letter-spacing: .16em; margin: 0 0 .7rem; text-transform: uppercase; }
    h2 { color: var(--ivory); font: 500 1.35rem/1.2 var(--font-display); margin: 0 0 .8rem; }
  `,
})
export class SectionPanel {
  readonly title = input.required<string>();
  readonly eyebrow = input('');
}
