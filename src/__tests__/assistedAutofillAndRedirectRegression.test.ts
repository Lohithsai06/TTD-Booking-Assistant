// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AutofillEngine, smallestExactText, selectTTDDropdown, ITTDDOMAdapter } from '../services/autofillEngine';

describe('P0 Redirect Regression & Assisted Fill Suite', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('Priority 1: Prevention of Unintended Navigation / Feedback Redirect', () => {
    it('1. smallestExactText strictly avoids matching single-letter queries ("F") to "Feedback" links', () => {
      // Build a simulated footer containing the Feedback contact link
      const footer = document.createElement('footer');
      const feedbackLink = document.createElement('a');
      feedbackLink.href = 'https://www.tirumala.org/Contactus.aspx#Feedback';
      feedbackLink.textContent = 'Feedback';
      footer.appendChild(feedbackLink);
      document.body.appendChild(footer);

      // In the form container, provide a real Female option
      const form = document.createElement('div');
      form.className = 'form-container';
      const femaleSpan = document.createElement('span');
      femaleSpan.className = 'dropdown-item';
      femaleSpan.textContent = 'Female';
      form.appendChild(femaleSpan);
      document.body.appendChild(form);

      // Test smallestExactText with single-letter alias "F"
      const matchForF = smallestExactText('F', document.body);
      // "F" should NEVER match the feedback link!
      expect(matchForF).not.toBe(feedbackLink);

      // When querying 'Feedback', even if an anchor link exists, it must be excluded
      const matchFeedback = smallestExactText('Feedback', document.body);
      expect(matchFeedback).toBeNull();
    });

    it('2. smallestExactText excludes any elements inside nav, header, or footer', () => {
      const nav = document.createElement('nav');
      const navItem = document.createElement('div');
      navItem.textContent = 'Female';
      nav.appendChild(navItem);
      document.body.appendChild(nav);

      // In a nav element, it must not be picked up
      const foundInNav = smallestExactText('Female', document.body);
      expect(foundInNav).toBeNull();

      // If placed inside normal content, it should match
      const main = document.createElement('main');
      const validItem = document.createElement('div');
      validItem.textContent = 'Female';
      main.appendChild(validItem);
      document.body.appendChild(main);

      const foundInMain = smallestExactText('Female', document.body);
      expect(foundInMain).toBe(validItem);
    });

    it('3. selectTTDDropdown navigation guard aborts immediately if target is an anchor link', async () => {
      const link = document.createElement('a');
      link.href = 'https://www.tirumala.org/Contactus.aspx#Feedback';
      link.textContent = 'Female';
      document.body.appendChild(link);

      const clickSpy = vi.spyOn(link, 'click');

      // Attempt to select dropdown on the anchor element
      const result = await selectTTDDropdown(link, 'Female');

      // The guard must catch it, refuse to click, and return false
      expect(result).toBe(false);
      expect(clickSpy).not.toHaveBeenCalled();
    });

    it('4. selectTTDDropdown navigation guard aborts if clicked option inside dropdown is an anchor with href', async () => {
      const container = document.createElement('div');
      container.className = 'custom-dropdown';
      
      const anchorOption = document.createElement('a');
      anchorOption.href = 'https://www.tirumala.org/Contactus.aspx#Feedback';
      anchorOption.textContent = 'Feedback';
      container.appendChild(anchorOption);
      document.body.appendChild(container);

      const clickSpy = vi.spyOn(anchorOption, 'click');
      await selectTTDDropdown(container, 'Female');

      // The anchor link must never have been clicked!
      expect(clickSpy).not.toHaveBeenCalled();
    });
  });

  describe('Priority 3: Focus Field Helper', () => {
    it('5. focusField safely focuses input element without modifying input value', async () => {
      const row = document.createElement('div');
      row.className = 'pilgrim-row';
      const nameInput = document.createElement('input');
      nameInput.name = 'name';
      nameInput.value = 'Existing Name';
      row.appendChild(nameInput);
      document.body.appendChild(row);

      const focusSpy = vi.spyOn(nameInput, 'focus');

      // Mock ITTDDOMAdapter
      const mockAdapter: Partial<ITTDDOMAdapter> = {
        focusField: vi.fn((rowIndex: number, fieldName: string) => {
          if (rowIndex === 0 && fieldName.toLowerCase().includes('name')) {
            nameInput.focus();
            return { success: true, field: fieldName, rowIndex };
          }
          return { success: false, field: fieldName, rowIndex, error: 'Not found' };
        }),
      };

      const engine = new AutofillEngine(mockAdapter as ITTDDOMAdapter);
      const success = await engine.focusField(0, 'Name');

      expect(success).toBe(true);
      expect(focusSpy).toHaveBeenCalled();
      expect(nameInput.value).toBe('Existing Name'); // Value preserved untouched
    });
  });
});
