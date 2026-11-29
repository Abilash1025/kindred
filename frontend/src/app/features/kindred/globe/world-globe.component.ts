import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { firstValueFrom } from 'rxjs';
import { NUMERIC_TO_ALPHA2 } from '../../../core/kindred/country-geo';
import { MetadataService } from '../../../core/services/metadata.service';
import { type GlobeCountry, GlobeEngine, type GlobeHover, type GlobePalette } from './globe-engine';

const MAP_URL = '/geo/countries-110m.json';

type CountryProps = { name?: string };

function readPalette(host: HTMLElement): GlobePalette {
  const css = getComputedStyle(host);
  const burgundy = css.getPropertyValue('--burgundy').trim() || '#8b1e3f';
  return {
    seaLight: '#f2f7ff',
    seaDeep: '#b9d0f3',
    land: '#fbf3e4',
    border: 'rgba(31, 42, 68, 0.26)',
    active: '#f4bccb',
    hover: '#ffd89c',
    selected: burgundy,
    pin: burgundy,
    glow: 'rgba(143, 178, 236, 0.45)',
    night: 'rgba(31, 42, 68, 0.3)',
  };
}

function toCountries(topology: Topology): GlobeCountry[] {
  const collection = feature(topology, topology.objects['countries'] as GeometryCollection<CountryProps>) as FeatureCollection<
    Geometry,
    CountryProps
  >;
  return collection.features.map((f: Feature<Geometry, CountryProps>) => ({
    code: NUMERIC_TO_ALPHA2[String(f.id ?? '').padStart(3, '0')] ?? null,
    name: f.properties?.name ?? '',
    feature: f,
  }));
}

/** A real, draggable globe. Countries that have questions glow; tapping one reports its code. */
@Component({
  selector: 'kd-world-globe',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wg" #host>
      <canvas
        #canvas
        class="wg__canvas"
        role="img"
        aria-label="Interactive globe. Drag to spin it and tap a glowing country to see its questions. The country search next to it does the same."
      ></canvas>
      <span class="wg__tip" #tip hidden></span>
      @if (state() === 'loading') {
        <span class="wg__status" role="status">Spinning up the globe…</span>
      } @else if (state() === 'failed') {
        <span class="wg__status" role="alert">The globe could not load. The country search still works.</span>
      }
    </div>
  `,
})
export class WorldGlobeComponent {
  private readonly http = inject(HttpClient);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly meta = inject(MetadataService);

  /** Question counts per country code; countries missing here stay quiet. */
  readonly counts = input.required<ReadonlyMap<string, number>>();
  readonly selected = input('');
  readonly pick = output<string>();

  protected readonly state = signal<'loading' | 'ready' | 'failed'>('loading');

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly tip = viewChild.required<ElementRef<HTMLElement>>('tip');

  private engine: GlobeEngine | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private names = new Map<string, string>();
  private readonly engineReady = signal(false);
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.start());

    effect(() => {
      const counts = this.counts();
      if (this.engineReady()) this.engine?.setCounts(counts);
    });
    effect(() => {
      const code = this.selected();
      if (this.engineReady()) this.engine?.setSelected(code);
    });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.resizeObserver?.disconnect();
      this.engine?.destroy();
      this.engine = null;
    });
  }

  private async start(): Promise<void> {
    let countries: GlobeCountry[];
    try {
      const topology = await firstValueFrom(this.http.get<Topology>(MAP_URL));
      countries = toCountries(topology);
    } catch (err) {
      console.error(`Could not load the world map from ${MAP_URL}`, err);
      this.state.set('failed');
      return;
    }
    if (this.destroyed) return;

    this.names = new Map(countries.filter((c) => c.code).map((c) => [c.code as string, c.name]));
    const canvas = this.canvas().nativeElement;
    const host = this.host().nativeElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      this.zone.runOutsideAngular(() => {
        this.engine = new GlobeEngine(canvas, countries, readPalette(host), reduced, {
          onHover: (hover) => this.showTip(hover),
          onPick: (code) => this.zone.run(() => this.pick.emit(code === this.selected() ? '' : code)),
        });
        this.resizeObserver = new ResizeObserver(() => this.fit());
        this.resizeObserver.observe(host);
      });
    } catch (err) {
      console.error('Could not start the globe', err);
      this.state.set('failed');
      return;
    }

    this.fit();
    this.state.set('ready');
    this.engineReady.set(true);
  }

  private fit(): void {
    const host = this.host().nativeElement;
    const size = Math.floor(Math.min(host.clientWidth, host.clientHeight || host.clientWidth));
    if (size > 0) this.engine?.resize(size, size, Math.min(2, window.devicePixelRatio || 1));
  }

  private showTip(hover: GlobeHover | null): void {
    const tip = this.tip().nativeElement;
    if (!hover) {
      tip.hidden = true;
      return;
    }
    const known = this.meta.countryName(hover.code);
    const name = known === hover.code ? (this.names.get(hover.code) ?? known) : known;
    const count = this.counts().get(hover.code) ?? 0;
    tip.textContent =
      count > 0 ? `${name} · ${count} ${count === 1 ? 'question' : 'questions'}` : `${name} · no questions yet`;
    tip.hidden = false;
    tip.style.transform = `translate(${Math.round(hover.x)}px, ${Math.round(hover.y)}px) translate(-50%, calc(-100% - 14px))`;
  }
}
