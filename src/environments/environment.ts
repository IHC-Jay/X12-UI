// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

import { allowedEnvironments } from './environment.shared';

export const environment = {
  production: true,
  org:'',
  orgType:'',

  tpDevUrl:'TradingPartner',
  rtDevTransUrl:'Transaction',
  batchDevTransUrl:'',
  batchDevWFUrl:'',
  rtDevWFUrl:'',
  batchDevKwUrl:'',

  tpQaUrl:'TradingPartner',
  rtQaTransUrl:'Transaction',
  batchQaTransUrl:'',
  batchQaWFUrl:'',
  rtQaWFUrl:'',
  batchQaKwUrl:'',

  tpUatUrl:'TradingPartner',
  rtUatTransUrl:'Transaction',
  batchUatTransUrl:'',
  batchUatWFUrl:'',
  rtUatWFUrl:'',
  batchUatKwUrl:'',

  tpProdUrl:'TradingPartner',
  rtProdTransUrl:'Transaction',
  batchProdTransUrl:'',
  batchProdWFUrl:'',
  rtProdWFUrl:'',
  batchProdKwUrl:'',

  tpType:'',
  logo:'',
  appVersion: 'local-2026.12.31.1',
  x12ValidationBaseUrl: 'http://lp-itfdev04:8585',
  allowedEnvironments,
  rtRoutes:[],
  batchRoutes: []

};


