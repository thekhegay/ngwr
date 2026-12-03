import { Component, signal } from '@angular/core';

import { WrTransfer, type WrTransferItem } from 'ngwr/transfer';

@Component({
  selector: 'ngwr-transfer-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrTransfer],
  template: `<wr-transfer [items]="permissions" [(value)]="granted" />`,
})
export default class TransferPreview {
  protected readonly permissions: readonly WrTransferItem[] = [
    { value: 'read', label: 'Read records' },
    { value: 'write', label: 'Create and edit' },
    { value: 'delete', label: 'Delete records' },
    { value: 'export', label: 'Export to CSV' },
  ];
  protected readonly granted = signal<readonly unknown[]>(['read']);
}
