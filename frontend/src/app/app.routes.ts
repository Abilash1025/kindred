import { Routes } from '@angular/router';
import { RoutePlaceholderComponent } from './features/kindred/route-placeholder.component';

/**
 * Kindout is one page. Every URL renders the page and picks a tab;
 * detail/info URLs additionally open their component in a sheet over it,
 * so old links (notifications, shares, bookmarks) keep working.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/kindred/kindred-page.component').then((m) => m.KindredPageComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Kindout — Kind words are light, but they land.',
        component: RoutePlaceholderComponent,
        data: { tab: 'wall' },
      },
      {
        path: 'letters',
        pathMatch: 'full',
        title: 'Read letters — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'letters', sub: 'read' },
      },
      {
        path: 'letters/write',
        title: 'Write a letter — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'letters', sub: 'write' },
      },
      {
        path: 'letters/:publicId',
        title: 'Letter — Kindout',
        loadComponent: () =>
          import('./features/letters/letter-detail.component').then((m) => m.LetterDetailComponent),
        data: { tab: 'letters', sub: 'read', sheet: true },
      },
      {
        path: 'kindness',
        pathMatch: 'full',
        title: 'Ask for kindness — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'letters', sub: 'ask' },
      },
      {
        path: 'kindness/request',
        title: 'Ask for kindness — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'letters', sub: 'ask' },
      },
      {
        path: 'kindness/give',
        title: 'Give kindness — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'letters', sub: 'give' },
      },
      {
        path: 'perspectives',
        pathMatch: 'full',
        title: 'Ask the world — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'world' },
      },
      {
        path: 'perspectives/ask',
        title: 'Ask the world — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'world', focusAsk: true },
      },
      {
        path: 'perspectives/:publicId',
        title: 'Question — Kindout',
        loadComponent: () =>
          import('./features/perspectives/question-detail.component').then(
            (m) => m.QuestionDetailComponent,
          ),
        data: { tab: 'world', sheet: true },
      },
      {
        path: 'inbox',
        title: 'Your mailbox — Kindout',
        component: RoutePlaceholderComponent,
        data: { tab: 'mailbox' },
      },
      {
        path: 'saved',
        title: 'Saved moments — Kindout',
        loadComponent: () =>
          import('./features/saved/saved-moments.component').then((m) => m.SavedMomentsComponent),
        data: { tab: 'mailbox', sheet: true, wide: true },
      },
      {
        path: 'session-recovery',
        title: 'Keep your mailbox — Kindout',
        loadComponent: () =>
          import('./features/session-recovery/session-recovery.component').then(
            (m) => m.SessionRecoveryComponent,
          ),
        data: { tab: 'mailbox', sheet: true, wide: true },
      },
      {
        path: 'safety',
        title: 'Safety centre — Kindout',
        loadComponent: () =>
          import('./features/info/safety-centre.component').then((m) => m.SafetyCentreComponent),
        data: { tab: 'wall', sheet: true, wide: true },
      },
      {
        path: 'privacy',
        title: 'Privacy — Kindout',
        loadComponent: () =>
          import('./features/info/privacy-policy.component').then((m) => m.PrivacyPolicyComponent),
        data: { tab: 'wall', sheet: true, wide: true },
      },
      {
        path: 'about',
        title: 'About — Kindout',
        loadComponent: () =>
          import('./features/info/about-kindred.component').then((m) => m.AboutKindoutComponent),
        data: { tab: 'wall', sheet: true, wide: true },
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
