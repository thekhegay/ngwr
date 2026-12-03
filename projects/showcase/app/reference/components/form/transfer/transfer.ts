import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';

import { WrTransfer, type WrTransferItem, type WrTransferSize } from 'ngwr/transfer';

import TransferPreview from './transfer.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-transfer-page',
  templateUrl: './transfer.html',
  imports: [
    TransferPreview,
    DocOverviewComponent,
    JsonPipe,
    WrTransfer,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class TransferComponent {
  protected readonly permissions: readonly WrTransferItem[] = [
    { value: 'read', label: 'Read records' },
    { value: 'write', label: 'Create and edit' },
    { value: 'delete', label: 'Delete records' },
    { value: 'export', label: 'Export to CSV' },
    { value: 'invite', label: 'Invite teammates' },
    { value: 'billing', label: 'Manage billing' },
    { value: 'audit', label: 'Read the audit log', disabled: true },
  ];

  protected readonly sizes: readonly WrTransferSize[] = ['sm', 'md', 'lg'];

  protected readonly granted = signal<readonly unknown[]>(['read']);
  protected readonly searchGranted = signal<readonly unknown[]>([]);

  protected readonly snippets = {
    basic: `<wr-transfer [items]="permissions" [(value)]="granted" />`,
    searchable: `<wr-transfer
  searchable
  sourceTitle="All permissions"
  targetTitle="Granted"
  [items]="permissions"
  [(value)]="granted"
/>`,
    sizes: `<wr-transfer size="sm" searchable [items]="permissions" [(value)]="granted" />
<wr-transfer size="md" searchable [items]="permissions" [(value)]="granted" />
<wr-transfer size="lg" searchable [items]="permissions" [(value)]="granted" />`,
    forms: `<!-- Signal Forms -->
<wr-transfer [items]="permissions" [formField]="form.granted" />

<!-- Reactive forms -->
<wr-transfer [items]="permissions" [formControl]="granted" />`,
  };

  protected readonly api = API.WrTransfer;
}
