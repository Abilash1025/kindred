import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PlatformMetadata } from '../models/kindred.models';

@Injectable({ providedIn: 'root' })
export class MetadataService {
  private readonly http = inject(HttpClient);
  readonly metadata = signal<PlatformMetadata | null>(null);

  async load(): Promise<PlatformMetadata> {
    const existing = this.metadata();
    if (existing) {
      return existing;
    }
    const meta = await firstValueFrom(this.http.get<PlatformMetadata>('/api/meta'));
    this.metadata.set(meta);
    return meta;
  }

  countryName(code: string | null | undefined): string {
    if (!code) {
      return 'Anonymous origin';
    }
    const match = this.metadata()?.countries.find((c) => c.code === code);
    return match ? match.name : code;
  }

  letterCategoryLabel(code: string): string {
    return (
      this.metadata()?.letterCategories.find((c) => c.code === code)?.label ?? code
    );
  }

  kindnessCategoryLabel(code: string): string {
    return (
      this.metadata()?.kindnessCategories.find((c) => c.code === code)?.label ?? code
    );
  }

  perspectiveCategoryLabel(code: string): string {
    return (
      this.metadata()?.perspectiveCategories.find((c) => c.code === code)?.label ?? code
    );
  }
}
