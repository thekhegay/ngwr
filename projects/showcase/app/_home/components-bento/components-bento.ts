/**
 * Components bento: four columns of mini-UI tiles, each a live
 * composed scene built from real ngwr components. Every field is
 * editable, every toggle responds, the theme segmented actually drives
 * `WrTheme`, and the tabs / pagination switch state.
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Check, CreditCard, Folder, House, Settings } from 'lucide';
import { WrAlert } from 'ngwr/alert';
import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrDecode } from 'ngwr/animations/decode';
import { WrAvatar } from 'ngwr/avatar';
import { WrBadge, WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrCounter } from 'ngwr/counter';
import { WrEmpty } from 'ngwr/empty';
import { WrFormField } from 'ngwr/form';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';
import { WrInput, WrInputGroup, WrInputPrefix } from 'ngwr/input';
import { WrPagination } from 'ngwr/pagination';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrSkeleton } from 'ngwr/skeleton';
import { WrSwitch } from 'ngwr/switch';
import { WrTab, WrTabs } from 'ngwr/tabs';
import { WrTheme, type WrThemeMode } from 'ngwr/theme';
import { WrToast } from 'ngwr/toast';
import { WrTypography } from 'ngwr/typography';

import { DocCodeComponent } from '#core/components';
import { ROUTES, wrPath } from '#routes';

@Component({
  selector: 'ngwr-components-bento',
  templateUrl: './components-bento.html',
  styleUrl: './components-bento.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    WrAlert,
    WrAvatar,
    WrBadge,
    WrButton,
    WrCheckbox,
    WrCounter,
    WrSkeleton,
    WrEmpty,
    WrFormField,
    WrInput,
    WrInputGroup,
    WrInputPrefix,
    WrPagination,
    WrSegmented,
    WrSwitch,
    WrTab,
    WrTabs,
    WrTag,
    WrTypography,
    DocCodeComponent,
    WrBlurReveal,
    WrDecode,
  ],
  providers: [
    provideWrIcons(
      wrLucideIcons({
        checkmark: Check,
        'credit-card': CreditCard,
        folder: Folder,
        home: House,
        cog: Settings,
      })
    ),
  ],
  host: { class: 'ngwr-cbento' },
})
export class ComponentsBento {
  private readonly toast = inject(WrToast);
  protected readonly theme = inject(WrTheme);

  protected readonly catalog = wrPath(ROUTES.reference, ROUTES.reference.components);

  // Sign-up form
  protected readonly fullName = signal('Alice Kim');
  protected readonly signupEmail = signal('alice@ngwr.dev');
  protected readonly signupPassword = signal('correct-horse-battery');
  protected readonly signupConfirm = signal('correct-horse-battery');
  protected readonly agreeTerms = signal(true);

  // Payment
  protected readonly payAmount = signal('129.99');
  protected readonly payHolder = signal('Roman K.');

  // Notifications
  protected readonly notifPush = signal(true);
  protected readonly notifDigest = signal(false);
  protected readonly notifBeta = signal(true);

  // Tabs
  protected readonly activeTab = signal<string>('overview');

  // Pagination
  protected readonly page = signal(2);

  // Profile validation
  protected readonly username = signal('alice_kim');
  protected readonly workspace = signal('acme-team');

  // Theme switcher
  protected readonly themeOptions: readonly WrSegmentedOption<WrThemeMode>[] = [
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
    { label: 'Auto', value: 'auto' },
  ];

  // Search
  protected readonly searchQuery = signal('');

  /**
   * The person on the profile tile and, it is the same photograph,
   * the named face in the avatar stack on the team tile. One constant rather than
   * three literals, because the name is rendered in the card, spoken through
   * the avatar's `alt`, and repeated in the follow toast, and it had already
   * drifted: the card read "Roman Kim" over a photograph of a woman.
   */
  protected readonly profileName = 'Sofia Marin';

  // Static content
  protected readonly emptyTitle = 'No projects yet';
  protected readonly emptyHint = 'Create your first project to get started.';
  protected readonly codeSnippet = `import { WrButton } from 'ngwr/button';

@Component({
  imports: [WrButton],
  template: \`<wr-btn color="primary">Save</wr-btn>\`,
})
export class Demo {}`;

  /**
   * End a sentence that finishes with something a visitor typed.
   *
   * Every field in this bento is live, so the tail of these messages is
   * whatever is in the input — and a name is very often already terminated:
   * the card-holder seed is `Roman K.`, which rendered
   * `$129.99 from Roman K..`. Dropping the period from the seed would only move
   * the defect to every value that does NOT end in punctuation, so the decision
   * belongs here, where the last character is known.
   */
  private terminate(sentence: string): string {
    const trimmed = sentence.trimEnd();
    return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  }

  // Action handlers
  protected onCreateAccount(): void {
    this.toast.show({
      type: 'success',
      title: 'Welcome to ngwr!',
      message: this.terminate(`Account ready for ${this.fullName().trim() || 'you'}`),
    });
  }

  protected onPay(): void {
    this.toast.show({
      type: 'success',
      title: 'Payment received',
      message: this.terminate(`$${this.payAmount().trim()} from ${this.payHolder().trim() || 'card'}`),
    });
  }

  protected onNewProject(): void {
    this.toast.show({ type: 'info', message: 'Project wizard would open here.' });
  }

  protected onFollow(): void {
    this.toast.show({ type: 'success', message: `Now following ${this.profileName}.` });
  }

  protected onThemeChange(mode: WrThemeMode | null): void {
    // `wr-segmented` can publish `null` for "nothing selected", which is not a theme.
    if (mode) this.theme.set(mode);
  }
}
