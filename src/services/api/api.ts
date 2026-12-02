import axios from 'axios';
import {Platform} from 'react-native';
import Snackbar from 'react-native-snackbar';
import screenName from '../../navigation/screenName';
import {navigateAndSimpleReset} from '../../utility/navigationService';
import constant from '../config/constant';
import {getErrorMessage} from '../../utility/functions/comman';

const CancelToken = axios.CancelToken;
const source = CancelToken.source();
var isLogout = false;
const axiosInstance = axios.create({
  baseURL: constant.baseURL,
  // cancelToken: source.token,
  headers: {
    'X-Device-Type': Platform.OS,
    //'Content-Type': 'multipart/form-data',
    // 'Cache-Control': 'no-cache',
    // Pragma: 'no-cache',
    // Expires: '0',
  },
});

axiosInstance.interceptors.request.use(
  async config => {
    //do want you wont to do before call
    return config;
  },
  error => {
    console.log('error', error);
    return Promise.reject(error);
  },
);

// Relogin the user if the token expires
axiosInstance.interceptors.response.use(
  async response => {
    isLogout = false;
    return response;
  },
  async function (error) {
    if (error?.response?.status === 401) {
      // navigateAndSimpleReset(screenName.session, 0);
      if (!isLogout) {
        isLogout = true;
        navigateAndSimpleReset(screenName.sessionOut, 0); // source.cancel('Operation becouse of status code 401');
      }

      // source.cancel('Operation becouse of status code 401');
      //do what you want to do in here
    } else if (
      error?.response?.status === 422 ||
      error?.response?.status === 451
    ) {
      const errObj = error?.response?.data?.error;
      const firstKey =
        errObj && typeof errObj === 'object' ? Object.keys(errObj)[0] : null;
      const firstMsg = firstKey ? errObj[firstKey]?.[0] : null;
      Snackbar.show({
        text:
          typeof firstMsg === 'string' && firstMsg.trim()
            ? firstMsg
            : getErrorMessage(error, 'Something went wrong! Please try again.'),
      });
    }
    return Promise.reject(error);
  },
);
const ecomInstance = axios.create({
  baseURL: constant.ecomBaseUrl,
  // cancelToken: source.token,
  headers: {
    //'Content-Type': 'multipart/form-data',
    // 'Cache-Control': 'no-cache',
    // Pragma: 'no-cache',
    // Expires: '0',
  },
});

ecomInstance.interceptors.request.use(
  async config => {
    //do want you wont to do before call
    return config;
  },
  error => {
    return Promise.reject(error);
  },
);

// Relogin the user if the token expires
ecomInstance.interceptors.response.use(
  async response => response,
  async function (error) {
    if (error?.response?.status === 401) {
      // navigateAndSimpleReset(screenName.session, 0);
      if (!isLogout) {
        isLogout = true;
        navigateAndSimpleReset(screenName.sessionOut, 0); // source.cancel('Operation becouse of status code 401');
      }

      // source.cancel('Operation becouse of status code 401');
      //do what you want to do in here
    } else if (
      error?.response?.status === 422 ||
      error?.response?.status === 451
    ) {
      const errObj = error?.response?.data?.error;
      const firstKey =
        errObj && typeof errObj === 'object' ? Object.keys(errObj)[0] : null;
      const firstMsg = firstKey ? errObj[firstKey]?.[0] : null;
      Snackbar.show({
        text:
          typeof firstMsg === 'string' && firstMsg.trim()
            ? firstMsg
            : getErrorMessage(error, 'Something went wrong! Please try again.'),
      });
    }
    return Promise.reject(error);
  },
);

export {axiosInstance, ecomInstance};
