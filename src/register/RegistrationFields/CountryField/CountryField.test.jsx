import React, { useState } from 'react';
import { Provider } from 'react-redux';

import { mergeConfig } from '@edx/frontend-platform';
import { injectIntl, IntlProvider } from '@edx/frontend-platform/i18n';
import {
  act, fireEvent, render, waitFor,
} from '@testing-library/react';
import { BrowserRouter as Router } from 'react-router-dom';
import configureStore from 'redux-mock-store';

import { COUNTRY_CODE_KEY, COUNTRY_DISPLAY_KEY } from './validator';
import { CountryField } from '../index';

const IntlCountryField = injectIntl(CountryField);
const mockStore = configureStore();

jest.mock('react-router-dom', () => {
  const mockNavigation = jest.fn();

  // eslint-disable-next-line react/prop-types
  const Navigate = ({ to }) => {
    mockNavigation(to);
    return <div />;
  };

  return {
    ...jest.requireActual('react-router-dom'),
    Navigate,
    mockNavigate: mockNavigation,
  };
});

describe('CountryField', () => {
  let props = {};
  let store = {};

  const reduxWrapper = children => (
    <IntlProvider locale="en">
      <Provider store={store}>{children}</Provider>
    </IntlProvider>
  );

  const routerWrapper = children => (
    <Router>
      {children}
    </Router>
  );

  const initialState = {
    register: {},
  };

  beforeEach(() => {
    store = mockStore(initialState);
    props = {
      countryList: [{
        [COUNTRY_CODE_KEY]: 'PK',
        [COUNTRY_DISPLAY_KEY]: 'Pakistan',
      }],
      selectedCountry: {
        countryCode: '',
        displayValue: '',
      },
      errorMessage: '',
      onChangeHandler: jest.fn(),
      handleErrorChange: jest.fn(),
      onFocusHandler: jest.fn(),
    };
    window.location = { search: '' };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Test Country Field', () => {
    mergeConfig({
      SHOW_CONFIGURABLE_EDX_FIELDS: true,
    });

    const emptyFieldValidation = {
      country: 'Select your country or region of residence',
    };

    it('should run country field validation when the user leaves the field', () => {
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');

      fireEvent.focus(countryInput);
      fireEvent.blur(countryInput, {
        target: { value: '', name: 'country' },
      });

      expect(props.handleErrorChange).toHaveBeenCalledTimes(2);
      expect(props.handleErrorChange).toHaveBeenLastCalledWith(
        'country',
        emptyFieldValidation.country,
      );
    });

    it('should run country field validation when country name is invalid', () => {
      props = { ...props, selectedCountry: { countryCode: '', displayValue: 'Pak' } };
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');

      fireEvent.focus(countryInput);
      fireEvent.blur(countryInput, {
        target: { value: 'Pak', name: 'country' },
      });

      expect(props.handleErrorChange).toHaveBeenCalledTimes(2);
      expect(props.handleErrorChange).toHaveBeenLastCalledWith(
        'country',
        'Country must match with an option available in the dropdown.',
      );
    });

    it('should not run country field validation when onBlur is fired by drop-down arrow icon click', () => {
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');
      const dropdownArrowIcon = container.querySelector('.btn-icon.pgn__form-autosuggest__icon-button');

      fireEvent.focus(countryInput);
      fireEvent.blur(countryInput, {
        target: { value: '', name: 'country' },
        relatedTarget: dropdownArrowIcon,
      });

      expect(props.handleErrorChange).toHaveBeenCalledTimes(1);
      expect(props.handleErrorChange).toHaveBeenCalledWith('country', '');
    });

    it('should update errors for frontend validations', () => {
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');

      fireEvent.focus(countryInput);
      fireEvent.blur(countryInput, { target: { value: '', name: 'country' } });

      expect(props.handleErrorChange).toHaveBeenLastCalledWith('country', emptyFieldValidation.country);
    });

    it('should show help text only while the field is in use', async () => {
      props = { ...props, helpText: ['Leaderboard help'] };
      const { container, queryByText } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');

      expect(queryByText('Leaderboard help')).toBeNull();
      fireEvent.focus(countryInput);
      expect(queryByText('Leaderboard help')).toBeTruthy();
      fireEvent.blur(countryInput);
      await waitFor(() => expect(queryByText('Leaderboard help')).toBeNull());
    });

    describe('with a country already filled in', () => {
      const countryList = [
        { [COUNTRY_CODE_KEY]: 'PK', [COUNTRY_DISPLAY_KEY]: 'Pakistan' },
        { [COUNTRY_CODE_KEY]: 'US', [COUNTRY_DISPLAY_KEY]: 'United States of America' },
      ];

      // Keeps the selected country in state, like ConfigurableRegistrationForm does.
      // eslint-disable-next-line react/prop-types
      const StatefulCountryField = ({ onChange, ...rest }) => {
        const [selectedCountry, setSelectedCountry] = useState({ countryCode: 'PK', displayValue: 'Pakistan' });
        return (
          <IntlCountryField
            {...rest}
            countryList={countryList}
            selectedCountry={selectedCountry}
            onChangeHandler={(e, value) => { onChange(value); setSelectedCountry(value); }}
          />
        );
      };

      it('should empty the box on focus so every country is listed', () => {
        const onChange = jest.fn();
        const { container } = render(routerWrapper(reduxWrapper(
          <StatefulCountryField {...props} onChange={onChange} />,
        )));
        const countryInput = container.querySelector('input[name="country"]');

        fireEvent.focus(countryInput);
        expect(onChange).toHaveBeenLastCalledWith({ countryCode: '', displayValue: '' });
        expect(countryInput.value).toEqual('');
        expect(countryInput.placeholder).toEqual('Pakistan');

        fireEvent.click(countryInput);
        expect(container.querySelectorAll('.dropdown-item').length).toEqual(2);
      });

      it('should put the country back if the user leaves without choosing', () => {
        const onChange = jest.fn();
        const { container } = render(routerWrapper(reduxWrapper(
          <StatefulCountryField {...props} onChange={onChange} />,
        )));
        const countryInput = container.querySelector('input[name="country"]');

        fireEvent.focus(countryInput);
        fireEvent.blur(countryInput);

        expect(onChange).toHaveBeenLastCalledWith({ countryCode: 'PK', displayValue: 'Pakistan' });
        expect(countryInput.value).toEqual('Pakistan');
        expect(props.handleErrorChange).not.toHaveBeenCalledWith('country', emptyFieldValidation.country);
      });

      it('should keep a newly chosen country', async () => {
        const onChange = jest.fn();
        const { container } = render(routerWrapper(reduxWrapper(
          <StatefulCountryField {...props} onChange={onChange} />,
        )));
        const countryInput = container.querySelector('input[name="country"]');

        fireEvent.focus(countryInput);
        fireEvent.click(countryInput);
        await act(async () => {});
        const usOption = [...container.querySelectorAll('.dropdown-item')]
          .find(item => item.textContent === 'United States of America');
        fireEvent.blur(countryInput, { relatedTarget: usOption });
        fireEvent.click(usOption);
        await act(async () => {});

        expect(onChange).toHaveBeenLastCalledWith({ countryCode: 'US', displayValue: 'United States of America' });
        expect(countryInput.value).toEqual('United States of America');
        expect(props.handleErrorChange).toHaveBeenLastCalledWith('country', '');
      });
    });

    it('should clear error on focus', () => {
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));
      const countryInput = container.querySelector('input[name="country"]');

      fireEvent.focus(countryInput);

      expect(props.handleErrorChange).toHaveBeenCalledTimes(1);
      expect(props.handleErrorChange).toHaveBeenCalledWith('country', '');
    });

    it('should update state from country code present in redux store', () => {
      store = mockStore({
        ...initialState,
        register: {
          ...initialState.register,
          backendCountryCode: 'PK',
        },
      });

      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));

      container.querySelector('input[name="country"]');
      expect(props.onChangeHandler).toHaveBeenCalledTimes(1);
      expect(props.onChangeHandler).toHaveBeenCalledWith(
        { target: { name: 'country' } },
        { countryCode: 'PK', displayValue: 'Pakistan' },
      );
    });

    it('should set option on dropdown menu item click', () => {
      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));

      const dropdownButton = container.querySelector('.pgn__form-autosuggest__icon-button');
      fireEvent.click(dropdownButton);

      const dropdownItem = container.querySelector('.dropdown-item');
      fireEvent.click(dropdownItem);

      expect(props.onChangeHandler).toHaveBeenCalledTimes(2);
      expect(props.onChangeHandler).toHaveBeenCalledWith(
        { target: { name: 'country' } },
        { countryCode: 'PK', displayValue: 'Pakistan' },
      );
    });

    it('should set value on change', () => {
      const { container } = render(
        routerWrapper(reduxWrapper(<IntlCountryField {...props} />)),
      );

      const countryInput = container.querySelector('input[name="country"]');
      fireEvent.change(countryInput, { target: { value: 'pak', name: 'country' } });

      expect(props.onChangeHandler).toHaveBeenCalledTimes(2);
      expect(props.onChangeHandler).toHaveBeenCalledWith(
        { target: { name: 'country' } },
        { countryCode: '', displayValue: 'pak' },
      );
    });

    it('should display error on invalid country input', () => {
      props = {
        ...props,
        errorMessage: 'country error message',
      };

      const { container } = render(routerWrapper(reduxWrapper(<IntlCountryField {...props} />)));

      const feedbackElement = container.querySelector('div[feedback-for="country"]');
      expect(feedbackElement).toBeTruthy();
      expect(feedbackElement.textContent).toEqual('country error message');
    });
  });
});
