import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { useIntl } from '@edx/frontend-platform/i18n';
import {
  FormAutosuggest, FormAutosuggestOption, FormControlFeedback, TransitionReplace,
} from '@openedx/paragon';
import classNames from 'classnames';
import PropTypes from 'prop-types';

import validateCountryField, { COUNTRY_CODE_KEY, COUNTRY_DISPLAY_KEY } from './validator';
import { clearRegistrationBackendError } from '../../data/actions';
import messages from '../../messages';

/**
 * Country field wrapper. It accepts following handlers
 * - handleChange for setting value change and
 * - handleErrorChange for setting error
 *
 * It is responsible for
 * - Auto populating country field if backendCountryCode is available in redux
 * - Performing country field validations
 * - clearing error on focus
 * - setting value on change and selection
 * - showing help text while the field is in use
 * - listing every country when opened, even if a country is already filled in
 */
const CountryField = (props) => {
  const {
    countryList,
    selectedCountry,
    onChangeHandler,
    handleErrorChange,
    onFocusHandler,
    helpText,
  } = props;
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();

  const countryFieldValue = {
    userProvidedText: selectedCountry.displayValue,
    selectionValue: selectedCountry.displayValue,
    selectionId: selectedCountry.countryCode,
  };

  const backendCountryCode = useSelector(state => state.register.backendCountryCode);

  const containerRef = useRef(null);
  const wasActive = useRef(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  // FormAutosuggest filters its list by the text in the box, so a filled-in country (e.g. the
  // GeoIP guess) would list only itself. The box is emptied while in use and this country is
  // put back if the user leaves without choosing another.
  const [stashedCountry, setStashedCountry] = useState(null);
  const isActive = hasFocus || isDropdownOpen;

  // FormAutosuggest keeps its open state private, so watch its listbox for options.
  useEffect(() => {
    const dropdown = containerRef.current?.querySelector('.pgn__form-autosuggest__dropdown');
    if (!dropdown) {
      return undefined;
    }
    const observer = new MutationObserver(() => setIsDropdownOpen(dropdown.children.length > 0));
    observer.observe(dropdown, { childList: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (backendCountryCode && backendCountryCode !== selectedCountry?.countryCode) {
      let countryCode = '';
      let countryDisplayValue = '';

      const countryVal = countryList.find(
        (country) => (country[COUNTRY_CODE_KEY].toLowerCase() === backendCountryCode.toLowerCase()),
      );
      if (countryVal) {
        countryCode = countryVal[COUNTRY_CODE_KEY];
        countryDisplayValue = countryVal[COUNTRY_DISPLAY_KEY];
      }
      onChangeHandler(
        { target: { name: 'country' } },
        { countryCode, displayValue: countryDisplayValue },
      );
    } else if (!selectedCountry.displayValue) {
      onChangeHandler(
        { target: { name: 'country' } },
        { countryCode: '', displayValue: '' },
      );
    }
  }, [backendCountryCode, countryList]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleOnBlur = (event) => {
    const { value } = event.target;

    const { error } = validateCountryField(
      value.trim(), countryList, formatMessage(messages['empty.country.field.error']), formatMessage(messages['invalid.country.field.error']),
    );
    handleErrorChange('country', error);
  };

  // Validate once the user is done with the field (focus gone and dropdown closed), not on every
  // input blur: picking an option or the arrow blurs the input first, and an error appearing
  // then would shift the list under the pointer.
  useEffect(() => {
    if (isActive) {
      wasActive.current = true;
      return;
    }
    if (!wasActive.current) {
      return;
    }
    wasActive.current = false;
    if (stashedCountry && !selectedCountry.displayValue) {
      onChangeHandler({ target: { name: 'country' } }, stashedCountry);
      setStashedCountry(null);
      return;
    }
    setStashedCountry(null);
    handleOnBlur({ target: { name: 'country', value: selectedCountry.displayValue || '' } });
  }, [isActive]); // eslint-disable-line react-hooks/exhaustive-deps

  const emptyForBrowsing = () => {
    const input = containerRef.current?.querySelector('input[name="country"]');
    if (isDropdownOpen || stashedCountry || !selectedCountry.countryCode || !input?.value) {
      return;
    }
    setStashedCountry({ ...selectedCountry });
    // Empty it through FormAutosuggest's own input handler: that updates its internal text in
    // the same event, so the click that opens the list right after is already unfiltered.
    // (Changing the `value` prop only reaches that text in a later render.)
    const setInputValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setInputValue.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const handleOnFocus = (event) => {
    handleErrorChange('country', '');
    dispatch(clearRegistrationBackendError('country'));
    onFocusHandler(event);
  };

  const handleContainerFocus = () => {
    setHasFocus(true);
    emptyForBrowsing();
  };

  const handleContainerBlur = (event) => {
    if (!containerRef.current?.contains(event.relatedTarget)) {
      setHasFocus(false);
    }
  };

  const handleOnChange = (value) => {
    onChangeHandler({ target: { name: 'country' } }, { countryCode: value.selectionId, displayValue: value.userProvidedText });
    if (value.selectionId !== '') {
      setStashedCountry(null);
      // The clicked option is removed from the page without firing blur, so re-check focus.
      setTimeout(() => setHasFocus(!!containerRef.current?.contains(document.activeElement)));
    }

    // We have put this check because proviously we also had onSelected event handler and we call
    // the onBlur on that event handler but now there is no such handler and we only have
    // onChange so we check the is there is proper sectionId which only be
    // proper one when we select it from dropdown's item otherwise its null.
    if (value.selectionId !== '') {
      handleOnBlur({ target: { name: 'country', value: value.userProvidedText } });
    }
  };

  const getCountryList = () => countryList.map((country) => (
    <FormAutosuggestOption key={country[COUNTRY_DISPLAY_KEY]} id={country[COUNTRY_CODE_KEY]}>
      {country[COUNTRY_DISPLAY_KEY]}
    </FormAutosuggestOption>
  ));

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="mb-4 country-field"
      ref={containerRef}
      onFocus={handleContainerFocus}
      onBlur={handleContainerBlur}
      // Safari does not focus buttons on click, so the dropdown arrow never fires onFocus.
      onMouseDown={emptyForBrowsing}
    >
      <FormAutosuggest
        floatingLabel={formatMessage(messages['registration.country.label'])}
        aria-label="form autosuggest"
        name="country"
        value={countryFieldValue || {}}
        placeholder={stashedCountry?.displayValue || ''}
        className={classNames({ 'form-field-error': props.errorMessage })}
        onFocus={(e) => handleOnFocus(e)}
        onChange={(value) => handleOnChange(value)}
      >
        {getCountryList()}
      </FormAutosuggest>
      <TransitionReplace>
        {isActive && helpText.length ? (
          <FormControlFeedback type="default" key="help-text" className="d-block form-text-size">
            {helpText.map((message, index) => (
              <span key={`help-text-${index.toString()}`}>
                {message}
                <br />
              </span>
            ))}
          </FormControlFeedback>
        ) : <div key="empty" />}
      </TransitionReplace>
      {props.errorMessage !== '' && (
        <FormControlFeedback
          key="error"
          className="form-text-size"
          hasIcon={false}
          feedback-for="country"
          type="invalid"
        >
          {props.errorMessage}
        </FormControlFeedback>
      )}
    </div>
  );
};

CountryField.propTypes = {
  countryList: PropTypes.arrayOf(
    PropTypes.shape({
      code: PropTypes.string,
      name: PropTypes.string,
    }),
  ).isRequired,
  errorMessage: PropTypes.string,
  onChangeHandler: PropTypes.func.isRequired,
  handleErrorChange: PropTypes.func.isRequired,
  helpText: PropTypes.arrayOf(PropTypes.string),
  onFocusHandler: PropTypes.func.isRequired,
  selectedCountry: PropTypes.shape({
    displayValue: PropTypes.string,
    countryCode: PropTypes.string,
  }),
};

CountryField.defaultProps = {
  errorMessage: null,
  helpText: [],
  selectedCountry: {
    value: '',
  },
};

export default CountryField;
