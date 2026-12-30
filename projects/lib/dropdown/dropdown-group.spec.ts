import { TestKey } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrDropdown, WrDropdownGroup, WrDropdownItem, WrDropdownMenu, WrDropdownSubmenu } from 'ngwr/dropdown';
import { afterEach, describe, expect, it } from 'vitest';

import { WrDropdownHarness } from './testing/wr-dropdown-harness';

@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem, WrDropdownGroup, WrDropdownSubmenu],
  template: `
    <button type="button" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-group label="File">
        <wr-dropdown-item>Copy</wr-dropdown-item>
        <wr-dropdown-item [wrDropdownSubmenu]="more">More</wr-dropdown-item>
      </wr-dropdown-group>
      <wr-dropdown-group label="Danger">
        <wr-dropdown-item>Delete</wr-dropdown-item>
      </wr-dropdown-group>
    </wr-dropdown-menu>
    <wr-dropdown-menu #more>
      <wr-dropdown-group label="Export">
        <wr-dropdown-item>PDF</wr-dropdown-item>
      </wr-dropdown-group>
    </wr-dropdown-menu>
  `,
})
class Host {}

describe('wr-dropdown-group', () => {
  afterEach(() => TestBed.resetTestingModule());

  const setup = async (): Promise<{ fixture: ComponentFixture<Host>; dropdown: WrDropdownHarness }> => {
    const fixture = TestBed.createComponent(Host);
    const dropdown = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrDropdownHarness);
    await dropdown.open();
    return { fixture, dropdown };
  };

  it('is a group named by its heading, which takes no focus', async () => {
    await setup();
    const group = document.querySelector('.wr-dropdown-group')!;
    const label = document.getElementById(group.getAttribute('aria-labelledby')!)!;

    expect(group.getAttribute('role')).toBe('group');
    expect(group.closest('[role="menu"]')).not.toBeNull();
    expect(label.textContent).toBe('File');
    expect(label.hasAttribute('tabindex')).toBe(false);
    expect(group.hasAttribute('tabindex')).toBe(false);
  });

  it('is read through the harness', async () => {
    const { dropdown } = await setup();
    const groups = await dropdown.getGroups();

    expect(await Promise.all(groups.map(group => group.getLabel()))).toEqual(['File', 'Danger']);
    expect(await groups[0].getItemTexts()).toEqual(['Copy', 'More']);
    expect(await dropdown.getGroups({ label: 'Danger' })).toHaveLength(1);
    expect(await dropdown.getItemTexts()).toEqual(['Copy', 'More', 'Delete']);
  });

  it('lets the arrows and the type-ahead pass over the headings', async () => {
    const { dropdown, fixture } = await setup();
    const trigger = await dropdown.host();
    const focused = (): string | undefined => document.activeElement?.textContent?.trim();
    const press = async (key: string): Promise<void> => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    };

    await trigger.sendKeys(TestKey.DOWN_ARROW);
    expect(focused()).toBe('Copy');
    await press('ArrowDown');
    await press('ArrowDown');
    expect(focused()).toBe('Delete');
    await press('ArrowDown');
    expect(focused()).toBe('Copy');
    // "Danger" is a heading, "Delete" the item.
    await press('d');
    expect(focused()).toBe('Delete');
  });

  it('works in a submenu', async () => {
    const { dropdown } = await setup();
    const submenu = await dropdown.openSubmenu('More');
    const [group] = await submenu.getGroups();

    expect(await group.getLabel()).toBe('Export');
    expect(await group.getItemTexts()).toEqual(['PDF']);
  });
});
