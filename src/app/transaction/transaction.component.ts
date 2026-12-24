import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';

import { FormBuilder, FormGroup, FormArray, FormControl, Validators, NgForm } from '@angular/forms';


import {TransRestServiceComponent} from '../services/transrest-service.component';
import { MatTableDataSource } from '@angular/material/table';
import {MatAccordion, MatExpansionModule} from '@angular/material/expansion';
import {MatRadioModule, MatRadioGroup} from '@angular/material/radio';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { Router, ActivatedRoute } from '@angular/router';
import {MatSelectModule,} from '@angular/material/select';
import {DisplayColumns} from './DisplayColumns'
import {SearchColumns} from './SearchColumns'

import {MatNativeDateModule} from '@angular/material/core';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {MatFormFieldModule} from '@angular/material/form-field';
import { MatMenu, MatMenuTrigger } from '@angular/material/menu';
import { MatSelect, MatSelectChange } from '@angular/material/select';
import { MatFormField } from '@angular/material/form-field';
import { catchError, Subscription } from 'rxjs';
import { environment } from '../../environments/environment';
import { Modalx12Component } from './transaction-details/modal/modal-x12.component';
import { X12LoadingDialogComponent } from './transaction-details/modal/x12-loading-dialog.component';
import { parseDays } from '../utils/parseDays';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogRef } from '@angular/material/dialog';
import { DateTimeUtils } from '../utils/date-time.utils';

    // =====================
    // Table & Paginator Events
    // =====================

import { StorageService } from '../services/storage.service';

@Component({
    selector: 'app-transaction',
    templateUrl: './transaction.component.html',
    styleUrls: ['./transaction.component.css'],
    standalone: false
})



export class TransactionComponent implements OnInit, AfterViewInit, OnDestroy {

  contextMenuPosition = { x: '0px', y: '0px' };

    // =====================
    // Custom Fields Helpers
    // =====================
  @ViewChild(MatMenuTrigger)
  contextMenu: MatMenuTrigger;

  nowDt = new Date((new Date().getTime() - (24 * 60 * 60 * 1000)));


  paramsList: string[];

    maxCount = ["10", "25", "50", "100", "200"];
    dispositions = ["All", "Processed", "Rejected", "Validation failed"];

    rightClickMenu: string[] = ['View the details in Same Window', 'View the details in New Tab', 'View the Claim as a Full X12'] ;

  org: string = `${environment.org}`;
  transactionTypes: string[] = [];
   pageLength= 25;
    initialTotalCount = 0;
    currentRemainingCount = 0;
    isTotalCountPending = false;
    hasMoreResults = false;
   pageIndex = 0;
   pageSize = 25;
   currentPageIndex = 0;
   startX12Id = 1;
   lastRowId = 1;
   @ViewChild('dataPaginator') dataPaginator: MatPaginator;


   nyiColumns = [
    {
      item_id: 'N/A' ,
      item_text: 'Not Implemented'
    }];

     transSearchStructArr: customSearchStruct[] =[];


  loading:boolean = false;
  searchTransaction:boolean = false;

  public size = 5;
  public pageNumber = 0;
  form!: FormGroup;
  dataTableLabel: string[] = [];
  dataTableKey: string[] = [];
  canRenderDetails = false;
  showDirection = false;
  showMode = false;
  conditionColumns: string[] = ['=', '!=', '%StartsWith', 'Contains', 'LIKE', 'NOT LIKE'];

  dataSource = new MatTableDataSource<any>;

  @ViewChild(MatSort) sort: MatSort;
  @ViewChild(MatPaginator) paginator: MatPaginator;

  @ViewChild(MatSort) set matSort(sort: MatSort) {
    if (!this.dataSource.sort) {
      console.debug("Set sort in ViewChild")
      this.dataSource.sort = sort;
    }
  }

  transactionsFields= [
    {
      key: 'Invalid',
      type: 'text',
      label: 'Select Transaction to view the Columns',

    // =====================
    // Transaction Type Change
    // =====================
      transactionCode: 'XXX',
    }];


  searchColumns= this.transactionsFields.slice();

  sub: Subscription | undefined;
  private formValueChangesSub: Subscription | undefined;
  private countLookupSub: Subscription | undefined;
  private openDetailsRedirectHandled = false;
  private requestId = '';
  private enableUserEditReset = false;
  private activeCountUniqId = '';

  selDropdownList = [];

  allDropdownList = [];

  selectedItems=[];

  usrSearchColumns: SearchColumns[] = [];
  usrDisplayColumns: DisplayColumns[] = [];

  formFields = {
      rowCnt: '',
      currentTransType: '',
      disposition: 'All',
      mode:'',
      direction: '',
      additional: '',
      startDate : "2023-01-12",
      endDate :"2023-01-12",
      startTm : "13:30",
      endTm: "13:30",
      dateTimeChangedByUser: false
  }

  staticSearchStr = "";
  additionalSearchStr = "";
  transUserFlds = "";
  fileName:string="";
  restoredSearchValues: { [key: string]: string } = {};
  fullX12LoadingRowId: number | null = null;
  activeFilterChips: string[] = [];
  private fullX12LoadingDialogRef: MatDialogRef<X12LoadingDialogComponent> | null = null;


  constructor(
    private TransactionService: TransRestServiceComponent,
    private formBuilder: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    public dialog: MatDialog,
    private storageService: StorageService
  ) {
    tpId: new FormControl();
  }

  get additionalControls() {
    return (this.form.get('additional') as FormArray).controls;
  }


  createinitForm(): FormGroup
  {
    console.info('Add new FormGroup for additional fields');
    return new FormGroup({
      'fld':new FormControl('FLD', Validators.required),
      'newFldValue':new FormControl('value', Validators.required),
    })
  }

  async ngOnInit() {
    console.info("ngOnInit Transactions for " + this.org );
    this.initSessionTab();
    this.initTransactionTypes();
    this.initForm();
    this.handleQueryParamsSessionStorage();
    this.initFromUserConfig();

    this.setFormControlValues();
    await this.initTransactionFieldsAndColumnsAsync();
    this.setDataSourceSort();

    // Call handleCustomFieldsAndSearch after all fields are initialized
    // This ensures additionalSearch filename filter is applied
    this.handleCustomFieldsAndSearch();

    this.setupUserEditResetHandlers();
    this.enableUserEditReset = true;
  }

  private setupUserEditResetHandlers() {
    this.formValueChangesSub = this.form.valueChanges.subscribe(() => {
      if (!this.enableUserEditReset) {
        return;
      }
      this.resetQueryParamSearchValues('form value changed');
    });
  }

  private resetQueryParamSearchValues(reason: string) {
    const hadQuerySearchValues =
      (this.requestId && this.requestId.trim().length > 0) ||
      (this.additionalSearchStr && this.additionalSearchStr.trim().length > 0) ||
      (this.fileName && this.fileName.trim().length > 0);

    if (!hadQuerySearchValues) {
      return;
    }

    console.info('Reset query-param search values due to user change: ' + reason, {
      requestId: this.requestId,
      additionalSearchStr: this.additionalSearchStr,
      fileName: this.fileName
    });

    this.requestId = '';
    this.additionalSearchStr = '';
    this.fileName = '';
    this.staticSearchStr = '';

    this.clearQueryParamsFromUrl(reason);
  }

  private clearQueryParamsFromUrl(reason: string) {
    const hasQueryParams = this.route.snapshot.queryParamMap.keys.length > 0;
    if (!hasQueryParams) {
      return;
    }

    console.info('Clearing URL query params due to user change: ' + reason, {
      queryParams: this.route.snapshot.queryParams
    });

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true
    });
  }

  // =====================
  // ngOnInit Refactor Helpers
  // =====================
  private initSessionTab() {
    this.storageService.removeItem("currentTab");
    this.storageService.setItem("currentTab", "Transactions");
    // Set endTm to current time when tab is selected
    this.setEndTimeToNow();
  }

  private initTransactionTypes() {
    if (this.org == 'SH') {
      this.transactionTypes = ["270", "271","276", "277", "277CA", "835", "837I", "837P", "837D", "999", "TA1"];
    } else {
      this.transactionTypes = [ "835", "837I", "837P", "837D", "999", "277CA", "TA1"];
    }
    this.formFields.currentTransType = '';
  }


  private initForm() {
    // Determine initial value for transType
    let initialTransType = '';
    const defaultMode = this.org === 'RCO' ? 'Batch' : 'RealTime';
    if (this.formFields && this.formFields.currentTransType) {
      initialTransType = this.formFields.currentTransType;
    } else if (this.transactionTypes && this.transactionTypes.length > 0) {
      initialTransType = this.transactionTypes[0];
    }
    this.form = this.formBuilder.group({
      rowCnt:['25', Validators.required],
      transType: [initialTransType, Validators.required],
      disposition: ['All', Validators.required],
      mode:[defaultMode, Validators.required],
      direction:['Inbound'],
      additional:this.formBuilder.array([this.createinitForm()])
    });
  }

  private handleQueryParamsSessionStorage() {

    console.info("Handle query params and session storage for Transactions");
      this.sub = this.route.queryParams.subscribe(params => {
        const openDetails = params['openDetails'] === 'true';

        // If openDetails flag is set, check for detailed nav data in localStorage
        if (openDetails && !this.openDetailsRedirectHandled) {
          this.openDetailsRedirectHandled = true;

          // Try to get additional params from localStorage if not in URL
          let navData: any = {};
          const transactionNavData = localStorage.getItem('transactionNavData');
          if (transactionNavData) {
            try {
              navData = JSON.parse(transactionNavData);
              localStorage.removeItem('transactionNavData'); // Clear after use
            } catch (e) {
              console.warn('Failed to parse transactionNavData from localStorage', e);
            }
          }

          // Build the redirect query params, using sessionStorage data as fallback
          const redirectParams: any = {
            ID: params['ID']
          };

          if (params['transConfig'] || navData.transConfig) {
            redirectParams.transConfig = params['transConfig'] || navData.transConfig;
          }
          if (params['transaction'] || navData.transaction) {
            redirectParams.transaction = params['transaction'] || navData.transaction;
          }
          if (params['mode'] || navData.mode) {
            redirectParams.mode = params['mode'] || navData.mode;
          }
          if (params['sessionID'] || params['SessionID'] || params['SessionId']) {
            redirectParams.sessionID = params['sessionID'] || params['SessionID'] || params['SessionId'];
          }
          if (params['Status'] || params['status']) {
            redirectParams.Status = params['Status'] || params['status'];
          }
          if (params['additionalSearch'] || navData.additionalSearch) {
            redirectParams.additionalSearch = params['additionalSearch'] || navData.additionalSearch;
          }
          if (params['searchTypeString']) {
            redirectParams.searchTypeString = params['searchTypeString'];
          }

          this.router.navigate(['/transaction/transaction-details'], {
            queryParams: redirectParams,
            replaceUrl: true
          });
          return;
        }

        const hasQueryValues = params !== undefined && Object.keys(params).length > 0;
        if (hasQueryValues) {
          const hasTransactionNavigationContext =
            !!params['ID'] ||
            !!params['transaction'] ||
            !!params['additionalSearch'] ||
            !!params['searchTypeString'] ||
            !!params['openDetails'] ||
            !!params['sessionID'] ||
            !!params['SessionID'] ||
            !!params['SessionId'];

          if (!hasTransactionNavigationContext) {
            console.info('Ignoring non-transaction query params; preserving session-restored transaction state.', {
              queryParams: params
            });
            return;
          }

          this.requestId = params['ID'] || '';
          let jsonString = params['transConfig'];

          // If transConfig not in URL params, try to get from localStorage
          if (!jsonString && hasTransactionNavigationContext) {
            const transactionNavData = localStorage.getItem('transactionNavData');
            if (transactionNavData) {
              try {
                const navData = JSON.parse(transactionNavData);
                jsonString = navData.transConfig;
              } catch (e) {
                console.warn('Failed to parse transactionNavData from localStorage', e);
              }
            }
          }

          if(jsonString !== undefined && jsonString !== null) {
            console.info("TransConfig from parent or sessionStorage: " + jsonString);
            const parsedConfig = JSON.parse(jsonString);
            this.formFields = { ...this.formFields, ...parsedConfig };
            if (!this.hasUserEditedDateTime(parsedConfig)) {
              const parsedObject = JSON.parse(this.storageService.getItem<any>('UserConfig') || '{}');
              this.applyDateTimeFromUserConfig(parsedObject);
            }
            console.info('Parsed Object:', this.formFields);
          } else {
            this.formFields.currentTransType =  params['transaction'] || '';
            this.transUserFlds = params['transUserFlds'];
            const parsedObject = JSON.parse(this.storageService.getItem<any>('UserConfig') || '{}');
            this.applyDateTimeFromUserConfig(parsedObject);
          }
          this.additionalSearchStr = params['additionalSearch'] || '';
          console.info("Query params, additionalSearchStr: " + this.additionalSearchStr +", " + this.formFields.currentTransType +", " + this.transUserFlds)
          this.fileName = this.extractFileNameFromAdditionalSearch(this.additionalSearchStr);
          console.log("Query params restored FileName filter: " + this.fileName)
        } else {
          console.info('No query params found for Transactions route; preserving session-restored state.');
        }

      });

    if (this.formFields.currentTransType === '') {
        let jsonString = this.storageService.getItem<any>('transConfig') ;
        console.info('Fetched transConfig from session storage: ' + jsonString);
        if (jsonString) {
          const parsedConfig = JSON.parse(jsonString);
          this.formFields = { ...this.formFields, ...parsedConfig };

          if (!this.hasUserEditedDateTime(parsedConfig)) {
            const parsedObject = JSON.parse(this.storageService.getItem<any>('UserConfig') || '{}');
            this.applyDateTimeFromUserConfig(parsedObject);
          }
          console.info("Start Time: " + this.formFields.startDate + ", " + this.formFields.startTm);
      }
    }

    this.restoreSearchStateFromSessionStorage();
  }

  private restoreSearchStateFromSessionStorage() {
    const hasQueryParams = this.route.snapshot.queryParamMap.keys.length > 0;
    if (hasQueryParams) {
      return;
    }

    const savedSearchTypeString = this.storageService.getItem<any>('transUserFlds') || '';
    if (!savedSearchTypeString || savedSearchTypeString.trim().length === 0) {
      return;
    }

    this.transUserFlds = savedSearchTypeString;
    const entries = savedSearchTypeString
      .split(';')
      .map(value => (value || '').trim())
      .filter(value => value.length > 0);

    const shouldRestoreStoredDateTime = this.formFields.dateTimeChangedByUser === true;

    let restoredSql = '';
    let restoredFileName = '';

    for (const entry of entries) {
      if (entry.startsWith('mode::')) {
        this.formFields.mode = entry.substring('mode::'.length).trim();
      } else if (entry.startsWith('transaction::')) {
        this.formFields.currentTransType = entry.substring('transaction::'.length).trim();
      } else if (entry.startsWith('status::')) {
        this.formFields.disposition = entry.substring('status::'.length).trim();
      } else if (entry.startsWith('count::')) {
        this.formFields.rowCnt = entry.substring('count::'.length).trim();
      } else if (entry.startsWith('ID::')) {
        this.requestId = entry.substring('ID::'.length).trim();
      } else if (entry.startsWith('startDtTm::')) {
        if (!shouldRestoreStoredDateTime) {
          continue;
        }
        const startDtTm = entry.substring('startDtTm::'.length).trim();
        const splitIndex = startDtTm.lastIndexOf(' ');
        if (splitIndex > 0) {
          this.formFields.startDate = startDtTm.substring(0, splitIndex).trim();
          this.formFields.startTm = startDtTm.substring(splitIndex + 1).trim();
        }
      } else if (entry.startsWith('endDtTm::')) {
        if (!shouldRestoreStoredDateTime) {
          continue;
        }
        const endDtTm = entry.substring('endDtTm::'.length).trim();
        const splitIndex = endDtTm.lastIndexOf(' ');
        if (splitIndex > 0) {
          this.formFields.endDate = endDtTm.substring(0, splitIndex).trim();
          this.formFields.endTm = endDtTm.substring(splitIndex + 1).trim();
        }
      } else if (entry.startsWith('sql::')) {
        restoredSql = entry.substring('sql::'.length).trim().replaceAll('%25', '%');
        const parsedValues = this.parseSqlSearchValues(restoredSql);
        this.restoredSearchValues = { ...this.restoredSearchValues, ...parsedValues };
      } else if (entry.startsWith("addSql::FileName=")) {
        restoredFileName = this.normalizeFileNameFilterValue(
          entry.substring("addSql::FileName=".length)
        );
      }
    }

    if (restoredSql.length > 0) {
      this.additionalSearchStr = restoredSql;
      const fileNameFromSql = this.extractFileNameFromAdditionalSearch(restoredSql);
      if (fileNameFromSql.length > 0) {
        this.fileName = fileNameFromSql;
      }
    } else if (restoredFileName.length > 0) {
      this.fileName = restoredFileName;
      this.additionalSearchStr = "FileName='" + restoredFileName.replaceAll("'", "''") + "'";
    }

    console.info('Restored transaction search state from session storage', {
      transType: this.formFields.currentTransType,
      mode: this.formFields.mode,
      disposition: this.formFields.disposition,
      rowCnt: this.formFields.rowCnt,
      requestId: this.requestId,
      additionalSearchStr: this.additionalSearchStr,
      fileName: this.fileName,
      restoredSearchKeys: Object.keys(this.restoredSearchValues)
    });
  }

  private parseSqlSearchValues(searchSql: string): { [key: string]: string } {
    const result: { [key: string]: string } = {};
    if (!searchSql || searchSql.trim().length === 0) {
      return result;
    }

    const normalizedSql = searchSql.replaceAll('%25', '%');
    const matcher = /([A-Za-z0-9_]+)\s*(?:=|LIKE)\s*'([^']*)'/gi;
    let match = matcher.exec(normalizedSql);

    while (match !== null) {
      const key = (match[1] || '').trim();
      const value = (match[2] || '').trim();
      if (key.length > 0) {
        result[key] = value;
      }
      match = matcher.exec(normalizedSql);
    }

    return result;
  }

  private extractSqlValueForKey(searchSql: string, key: string): string {
    if (!searchSql || !key) {
      return '';
    }

    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedKey + "\\s*(?:=|LIKE)\\s*'([^']*)'", 'i');
    const match = searchSql.match(regex);
    if (!match || !match[1]) {
      return '';
    }

    return match[1].replaceAll('%25', '%').trim();
  }

  private syncFormFieldsFromForm() {
    this.formFields.currentTransType = this.form.controls.transType.value;
    this.formFields.mode = this.form.controls.mode.value;
    this.formFields.disposition = this.form.controls.disposition.value;
    this.formFields.rowCnt = this.form.controls.rowCnt.value;
    this.formFields.direction = this.form.controls.direction.value;
  }

  private setEndTimeToNow() {
    if(this.formFields)
    {
      const { currentDt: endDt, currentTm: currentTm } = DateTimeUtils.GetCurrentDtTm();
      this.formFields.endDate = endDt;
      this.formFields.endTm = currentTm;

      console.info("End Time: " + this.formFields.endDate + ", " + this.formFields.endTm);
    }
  }

  private hasUserEditedDateTime(config: any): boolean {
    return !!(config && config.dateTimeChangedByUser === true);
  }

  private getStartDayOffsetFromUserConfig(parsedObject: any): number {
    if (parsedObject && parsedObject.TranTime) {
      const stDtStr = parsedObject.TranTime;
      const stDt = parseDays(stDtStr);
      console.info("Init date range from UserConfig TranTime: Search from " + stDt + " days. " + stDtStr);
      return stDt;
    }
    return 1;
  }

  private applyDateTimeFromUserConfig(parsedObject: any) {
    const stDt = this.getStartDayOffsetFromUserConfig(parsedObject);
    const dtObj = DateTimeUtils.GetStartEndDtTm(stDt);
    this.formFields.startDate = dtObj.startDt;
    this.formFields.startTm = dtObj.startTm;
    this.formFields.endDate = dtObj.endDt;
    this.formFields.endTm = dtObj.endTm;
    this.formFields.dateTimeChangedByUser = false;

    console.info("Start Time: " + this.formFields.startDate + ", " + this.formFields.startTm);
  }

  private hasUserEditedDateTimeInStoredConfig(): boolean {
    const jsonString = this.storageService.getItem<any>('transConfig');
    if (!jsonString) {
      return false;
    }

    try {
      const parsed = JSON.parse(jsonString);
      return this.hasUserEditedDateTime(parsed);
    } catch {
      return false;
    }
  }

  private initFromUserConfig() {
    console.info("Initialize from session UserConfig if available");
    const parsedObject = JSON.parse(this.storageService.getItem<any>('UserConfig') || '{}') ;
    if (parsedObject && Object.keys(parsedObject).length > 0) {
      const hasTransactionQueryContext =
        this.route.snapshot.queryParamMap.has('transaction') ||
        this.route.snapshot.queryParamMap.has('transConfig') ||
        this.route.snapshot.queryParamMap.has('ID');
      const hasPersistedTransConfig = !!(this.storageService.getItem<any>('transConfig'));
      const hasPersistedUserFields = !!(this.storageService.getItem<any>('transUserFlds'));
      const hasTransactionSessionContext = hasPersistedTransConfig || hasPersistedUserFields;
      const shouldApplyUserConfigDefaults = !hasTransactionQueryContext && !hasTransactionSessionContext;
      const shouldUseStoredDateTime = hasPersistedTransConfig && this.hasUserEditedDateTimeInStoredConfig();
      const shouldApplyDateTimeFromUserConfig = !hasTransactionQueryContext && !shouldUseStoredDateTime;

      if (shouldApplyUserConfigDefaults && parsedObject.TranType) {
        console.info("Init from session UserConfig: " + parsedObject.TranType + ", " + parsedObject.DispCnt + ", " + parsedObject.Mode);
        this.formFields.currentTransType = parsedObject.TranType;
        this.formFields.mode = parsedObject.Mode;
        this.formFields.rowCnt = parsedObject.DispCnt;
        this.form.controls.transType.setValue(this.formFields.currentTransType);
        this.form.controls.rowCnt.setValue(this.formFields.rowCnt);
        this.form.controls.mode.setValue(this.formFields.mode);
        this.pageSize = parsedObject.DispCnt;
      } else {
        console.info('Skipping UserConfig transaction type override due to query context', {
          hasTransactionQueryContext,
          hasTransactionSessionContext,
          currentTransType: this.formFields.currentTransType
        });
      }

      if (shouldApplyDateTimeFromUserConfig) {
        this.applyDateTimeFromUserConfig(parsedObject);
      } else {
        console.info('Using stored date/time because user modified it previously', {
          hasTransactionQueryContext,
          hasTransactionSessionContext,
          shouldUseStoredDateTime,
          startDate: this.formFields.startDate,
          startTm: this.formFields.startTm,
          endDate: this.formFields.endDate,
          endTm: this.formFields.endTm
        });
      }
    }
  }

  // parseDays now imported from utils

  private setFormControlValues() {
    this.form.controls.mode.setValue(this.formFields.mode);
    this.form.controls.transType.setValue(this.formFields.currentTransType);
    this.form.controls.disposition.setValue(this.formFields.disposition);
    this.form.controls.rowCnt.setValue(this.formFields.rowCnt);
  }

  private handleCustomFieldsAndSearch() {
    if (this.formFields.currentTransType !== '') {
      this.updateCustomFlds();
      this.searchTransaction = true;

      // If additionalSearch is set (e.g., from Summary filtering by filename), automatically execute search
      if (this.additionalSearchStr && this.additionalSearchStr.trim().length > 0) {
        console.info('AutoSearch triggered: additionalSearchStr = ' + this.additionalSearchStr);
        // Use setTimeout to ensure async execution after DOM is ready
        setTimeout(() => this.onSearchTransactions(), 100);
      }
    } else {
      this.clearSearch();
    }
  }

  private initTransactionFieldsAndColumnsAsync(): Promise<void> {
    return new Promise((resolve) => {
      console.info('Fetching TransactionFields and Display/Search Columns');
      this.TransactionService.fetchTransactionFields().subscribe((res: any) => {
        this.transactionsFields = [];
        for (var item of res) {
          this.transactionsFields.push({key: item.Key, type: item.Type, label: item.TransactionLabel, transactionCode: item.TransactionCode});
        }
        console.info("transactions Fields: " + this.transactionsFields.length);
        console.info("Init Usr Columns: " + this.usrDisplayColumns.length);
        this.TransactionService.fetchDisplayColumns("Default", "Transactions").subscribe((res: any) => {
          this.usrDisplayColumns.splice(0, this.usrDisplayColumns.length);
          this.usrDisplayColumns.push(...res);
          console.info("User display columns from fetchDisplayColumns: " + this.usrDisplayColumns.length);
          this.TransactionService.fetchSearchColumns("Default", "Transactions").subscribe((res: any) => {
            this.usrSearchColumns.splice(0, this.usrSearchColumns.length);
            this.usrSearchColumns.push(...res);
            console.info("User search columns from fetchSearchColumns: " + this.usrSearchColumns.length);
            if(this.formFields.currentTransType !== '') {
              this.transactionChange(this.formFields.currentTransType);
              console.info('Transaction search for: ' + this.formFields.currentTransType);
            } else {
              this.transactionChange(this.transactionTypes[0]);
            }
            console.info('Fetched TransactionFields and Display/Search Columns');
            resolve();
          });
        });
      });
    });
  }

  private setDataSourceSort() {
    if (!this.dataSource.sort) {
      console.debug("Set sort in ngInit");
      this.dataSource.sort = this.sort;
    }
  }

  ngAfterViewInit() {
    // this.dataSource.sort = this.sort;

    // =====================
    // Context Menu Handlers
    // =====================

  }

  ngOnDestroy(): void {
    if (this.sub) {
      this.sub.unsubscribe();
    }
    if (this.formValueChangesSub) {
      this.formValueChangesSub.unsubscribe();
    }
    if (this.countLookupSub) {
      this.countLookupSub.unsubscribe();
    }
  }

  get f() { return this.form.controls; }

  onSearchTransactions(resetPage: boolean = true) {
    this.canRenderDetails = false;
    if (this.countLookupSub) {
      this.countLookupSub.unsubscribe();
      this.countLookupSub = undefined;
    }
    this.activeCountUniqId = '';
    this.pageSize = Number(this.form.controls.rowCnt.value) || this.pageSize;
    if (resetPage) {
      this.currentPageIndex = 0;
      this.startX12Id = 1;
      this.initialTotalCount = 0;
      this.currentRemainingCount = 0;
      this.isTotalCountPending = false;
      this.hasMoreResults = false;
      if (this.dataPaginator) {
        this.dataPaginator.pageIndex = 0;
      }
    }
    this.buildParamsList();
    this.logSearchParams();
    this.ensureTransTypeSet();
    this.loading = true;
    const formArr = this.form.get('additional') as FormArray;
    console.info('onSearchTransactions: additionalSearchStr = "' + this.additionalSearchStr + '"');
    if (this.additionalSearchStr === '') {
      this.staticSearchStr = '';
      this.buildStaticSearchStr(formArr);
    } else {
      this.handleAdditionalSearchStr(formArr);
    }
    console.info('onSearchTransactions: after handleAdditional, staticSearchStr = "' + this.staticSearchStr + '"');
    this.handleSqlParam();
    console.info('onSearchTransactions: after handleSqlParam, paramsList = ', this.paramsList);
    this.saveSessionState();
    this.refreshActiveFilterChips();
    this.fetchTransactionData();
    this.paginator.pageSize = this.form.controls.rowCnt.value;
  }

  private refreshActiveFilterChips(): void {
    const chips: string[] = [];
    const transType = (this.form?.controls?.transType?.value || '').toString().trim();
    const mode = (this.form?.controls?.mode?.value || '').toString().trim();
    const disposition = (this.form?.controls?.disposition?.value || '').toString().trim();
    const requestId = (this.requestId || '').toString().trim();
    const fileNameFilter = this.getEffectiveFileNameFilter();

    if (transType.length > 0) {
      chips.push('Transaction: ' + transType);
    }

    if (mode.length > 0) {
      chips.push('Mode: ' + mode);
    }

    if (disposition.length > 0 && disposition !== 'All') {
      chips.push('Status: ' + disposition);
    }

    if (requestId.length > 0) {
      chips.push('ID: ' + requestId);
    }

    if (fileNameFilter.length > 0) {
      chips.push('FileName: ' + fileNameFilter);
    }

    const formArr = this.form?.get('additional') as FormArray;
    if (formArr && formArr.length > 0) {
      for (let i = 0; i < formArr.length; i++) {
        const fGrp = formArr.at(i) as FormGroup;
        const fieldName = (fGrp?.controls?.fld?.value || '').toString().trim();
        const fieldValue = (fGrp?.controls?.newFldValue?.value || '').toString().trim();
        if (fieldName.length > 0 && fieldValue.length > 0) {
          chips.push(fieldName + ': ' + fieldValue);
        }
      }
    }

    if (fileNameFilter.length === 0) {
      const startDate = (this.formFields?.startDate || '').toString().trim();
      const startTm = (this.formFields?.startTm || '').toString().trim();
      const endDate = (this.formFields?.endDate || '').toString().trim();
      const endTm = (this.formFields?.endTm || '').toString().trim();
      if (startDate.length > 0 && startTm.length > 0 && endDate.length > 0 && endTm.length > 0) {
        chips.push('Date/Time: ' + startDate + ' ' + startTm + ' to ' + endDate + ' ' + endTm);
      }
    }

    this.activeFilterChips = chips;
  }

  // --- onSearchTransactions helpers ---
  private buildParamsList() {
    this.paramsList = [];
    this.paramsList.push("mode::" + this.form.controls.mode.value);
    this.paramsList.push("transaction::" + this.form.controls.transType.value);
    this.paramsList.push("status::" + this.form.controls.disposition.value);
    const fileNameFilter = this.getEffectiveFileNameFilter();
    const hasFileNameFilter = fileNameFilter.length > 0;
    if (!hasFileNameFilter) {
      this.paramsList.push("startDtTm::" + this.formFields.startDate + " " + this.formFields.startTm);
    }
    this.paramsList.push("endDtTm::" + this.formFields.endDate + " " + this.formFields.endTm);
    if (!hasFileNameFilter && this.requestId && String(this.requestId).trim().length > 0) {
      this.paramsList.push("ID::" + this.requestId);
    }
    this.paramsList.push("pageIndex::" + this.currentPageIndex);
    this.paramsList.push("pageSize::" + this.form.controls.rowCnt.value);
    this.paramsList.push("startX12Id::" + this.startX12Id);
  }

  private logSearchParams() {
    console.info("onSearchTransactions count: " + this.form.controls.rowCnt.value);
    console.info("SearchTransactions Mode# " + this.form.controls.mode.value + ", " + this.form.controls.transType.value + ", " + this.form.controls.disposition.value);
    console.info("SearchTransactions Start# " + this.formFields.startDate + ", " + this.formFields.startTm);
    console.info("SearchTransactions End# " + this.formFields.endDate + ", " + this.formFields.endTm);
  }

  private ensureTransTypeSet() {
    if (this.form.controls.transType.value === '' && this.formFields.currentTransType !== '') {
      this.form.controls.transType.setValue(this.formFields.currentTransType);
    }
  }

  private buildStaticSearchStr(formArr: FormArray) {
    if (formArr.length >= 1) {
      for (let i = 0; i < formArr.length; i++) {
        let fGrp = formArr.at(i) as FormGroup;
        if (fGrp.controls.newFldValue.value === '') {
          console.info(fGrp.controls.fld.value + " is empty");
          continue;
        } else {
          console.info(fGrp.controls.fld.value + "= " + fGrp.controls.newFldValue.value);
        }
        for (let [ind, val] of this.transSearchStructArr.entries()) {
          if (
            fGrp.controls.fld.value === val.label &&
            val.transactionCode === this.form.controls.transType.value
          ) {
            let fldVal = fGrp.controls.newFldValue.value;
            console.info("transSearchStructArr " + ind + ": " + val.transactionCode + ", " + val.label + ", " + val.key + " = '" + fldVal + "'");
            if (val.key.toUpperCase().indexOf('DATE') >= 0 && fldVal.indexOf('-') >= 0) {
              fldVal = fldVal.replaceAll('-', '');
            }
            if (fldVal.indexOf('%') >= 0) {
              this.staticSearchStr += " AND " + val.key + " LIKE '" + fldVal + "'";
            } else {
              this.staticSearchStr += " AND " + val.key + "='" + fldVal + "'";
            }
          }
        }
      }
    }
  }

  private handleAdditionalSearchStr(formArr: FormArray) {
    console.info("handleAdditionalSearchStr: START with additionalSearchStr = " + this.additionalSearchStr);
    this.staticSearchStr = (this.additionalSearchStr || '').replaceAll('%25', '%');
    console.info("handleAdditionalSearchStr: SET staticSearchStr = " + this.staticSearchStr);

    const parsedFromSql = this.parseSqlSearchValues(this.staticSearchStr);
    this.restoredSearchValues = { ...this.restoredSearchValues, ...parsedFromSql };

    for (let i = 0; i < formArr.length; i++) {
      let fGrp = formArr.at(i) as FormGroup;
      for (let [ind, val] of this.transSearchStructArr.entries()) {
        if (
          this.additionalSearchStr.indexOf(val.key) >= 0 &&
          val.label === fGrp.controls.fld.value &&
          val.transactionCode === this.form.controls.transType.value
        ) {
          const restoredValueByKey = this.restoredSearchValues[val.key] || '';
          const usrVal = restoredValueByKey || this.extractSqlValueForKey(this.staticSearchStr, val.key);
          console.info('handleAdditionalSearchStr: Set: ' + val.transactionCode + ", " + val.key + " = '" + usrVal + "', " + val.label);
          if (usrVal.length > 0) {
            fGrp.controls.newFldValue.setValue(usrVal, { emitEvent: false });
          }
          break;
        }
      }
    }
    console.info("handleAdditionalSearchStr: END with staticSearchStr = " + this.staticSearchStr);
  }

  private handleSqlParam() {
    const fileNameFilter = this.getEffectiveFileNameFilter();
    const hasFileNameFilter = fileNameFilter.length > 0;
    if (hasFileNameFilter && (!this.staticSearchStr || this.staticSearchStr.trim().length === 0)) {
      const escapedFileName = fileNameFilter.replaceAll("'", "''");
      this.staticSearchStr = "FileName='" + escapedFileName + "'";
    }

    console.info('handleSqlParam: staticSearchStr = "' + this.staticSearchStr + '", length = ' + this.staticSearchStr.length);
    const isFileNameOnlySql = this.isFileNameOnlyFilter(this.staticSearchStr);
    if (hasFileNameFilter && isFileNameOnlySql) {
      console.info('handleSqlParam: Skipping sql::FileName to avoid duplicate with addSql::FileName');
      return;
    }

    if (this.staticSearchStr.length > 3) {
      this.staticSearchStr = this.staticSearchStr.replace('AND', '');
      this.staticSearchStr = this.staticSearchStr.replaceAll('%', '%25');
      console.info('handleSqlParam: ADDING to paramsList: sql::' + this.staticSearchStr);
      this.paramsList.push("sql::" + this.staticSearchStr);
    } else {
      console.info('handleSqlParam: staticSearchStr too short, NOT adding sql parameter');
    }
  }

  private saveSessionState() {
    this.syncFormFieldsFromForm();

    this.transUserFlds = '';
    this.paramsList.forEach(val => {
      this.transUserFlds += val + ';';
    });
    this.storageService.setItem("transUserFlds", this.transUserFlds);
    const jsonString = JSON.stringify(this.formFields);
    this.storageService.setItem("transConfig", jsonString);
  }

  private fetchTransactionData() {
    const transType = this.form.controls.transType.value;
    const mode = this.form.controls.mode.value;
    this.appendFileNameAddSqlIfNeeded(transType);
    if (transType === '270') {
      this.TransactionService.fetchEligibilityRequests(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      }, errorRes => {
        alert('Error in fetching EligibilityBenefit Requests: ' + errorRes);
        this.dataSource.data = [];
        this.loading = false;
      });
    } else if (transType === '271') {
      this.TransactionService.fetchEligibilityBenefitResponses(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '835') {
      console.info("835 search: " + this.staticSearchStr);
      this.TransactionService.fetchClaimPayment(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '837P') {
      console.info("837P search: " + this.staticSearchStr);
      this.paramsList.push(this.buildClaimVersionAddSql("005010X222A1"));
      this.TransactionService.fetchClaims(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '837I') {
      this.paramsList.push(this.buildClaimVersionAddSql("005010X223A2"));
      this.TransactionService.fetchClaims(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '837D') {
      this.paramsList.push(this.buildClaimVersionAddSql("005010X224A2"));
      this.TransactionService.fetchClaims(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '276') {
      this.TransactionService.fetchClaimStatusReq(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '277') {
      this.TransactionService.fetchClaimStatusResp(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === '277CA') {
      this.TransactionService.fetchClaimAcknowledgment(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
        this.dataSource.sort = this.sort;
        console.debug("Set sort after populating table");
      });
    } else if (transType === '999') {
      this.TransactionService.fetchImplementationAcknowledgment(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else if (transType === 'TA1') {
      this.TransactionService.fetchTA1(mode, this.paramsList).subscribe((res: any) => {
        this.handleFetchResult(res);
      });
    } else {
      this.searchColumns = [];
      this.selDropdownList = this.nyiColumns;
      this.canRenderDetails = true;
      this.loading = false;
      console.info("NotImplementd array: " + this.dataSource.data.length);
    }
  }

  private buildClaimVersionAddSql(versionId: string): string {
    let sql = "VersionReleaseIndustryIdenti='" + versionId + "'";
    const fileNameFilter = this.getEffectiveFileNameFilter();
    if (fileNameFilter.length > 0) {
      const escapedFileName = fileNameFilter.replaceAll("'", "''");
      sql += "::FileName='" + escapedFileName + "'";
    }
    return "addSql::" + sql;
  }

  private appendFileNameAddSqlIfNeeded(transType: string): void {
    if (transType === '837P' || transType === '837I' || transType === '837D') {
      return;
    }
    const fileNameFilter = this.getEffectiveFileNameFilter();
    if (fileNameFilter.length > 0) {
      const escapedFileName = fileNameFilter.replaceAll("'", "''");
      this.paramsList.push("addSql::FileName='" + escapedFileName + "'");
    }
  }

  private getEffectiveFileNameFilter(): string {
    const fromAdditionalSearch = this.extractFileNameFromAdditionalSearch(this.additionalSearchStr || '');
    if (fromAdditionalSearch.length > 0) {
      return fromAdditionalSearch;
    }

    const fromStaticSearch = this.extractFileNameFromAdditionalSearch(this.staticSearchStr || '');
    if (fromStaticSearch.length > 0) {
      return fromStaticSearch;
    }

    return this.normalizeFileNameFilterValue(this.fileName || '');
  }

  private extractFileNameFromAdditionalSearch(search: string): string {
    if (!search) return '';

    const quotedMatch = search.match(/FileName\s*=\s*'([^']+)'/i);
    if (quotedMatch && quotedMatch[1]) {
      return this.normalizeFileNameFilterValue(quotedMatch[1]);
    }

    const unquotedMatch = search.match(/FileName\s*=\s*([^;\s]+)/i);
    if (unquotedMatch && unquotedMatch[1]) {
      return this.normalizeFileNameFilterValue(unquotedMatch[1]);
    }

    return '';
  }

  private normalizeFileNameFilterValue(raw: string): string {
    let value = (raw || '').trim();
    if (!value) return '';

    if (value.startsWith("'")) value = value.substring(1);
    if (value.endsWith("'")) value = value.substring(0, value.length - 1);
    return value.trim();
  }

  private isFileNameOnlyFilter(search: string): boolean {
    const value = (search || '').trim();
    if (!value) return false;

    if (value.indexOf(' AND ') >= 0 || value.indexOf(';') >= 0) {
      return false;
    }

    return /^FileName\s*=\s*'[^']+'$/i.test(value);
  }

  private handleFetchResult(res: any) {
    if (res && !Array.isArray(res) && res.Items !== undefined) {
      this.dataSource.data = res.Items;
      const responseTotalRaw = res.totalCount;
      const responseTotal = Number(responseTotalRaw);
      const hasNumericTotal = responseTotalRaw !== null
        && responseTotalRaw !== undefined
        && responseTotalRaw !== ''
        && Number.isFinite(responseTotal);

      this.hasMoreResults = !!res.hasMore;
      this.isTotalCountPending = !hasNumericTotal;

      if (hasNumericTotal) {
        this.currentRemainingCount = responseTotal;
        if (this.initialTotalCount === 0) {
          this.initialTotalCount = this.currentRemainingCount;
        }
        this.pageLength = this.initialTotalCount;
      } else {
        this.initialTotalCount = 0;
        this.currentRemainingCount = 0;
        const currentPageSize = Number(this.form.controls.rowCnt.value) || this.pageSize || 25;
        const loadedRows = this.dataSource.data.length;
        const virtualLength = (this.currentPageIndex * currentPageSize) + loadedRows + (this.hasMoreResults ? 1 : 0);
        this.pageLength = Math.max(virtualLength, loadedRows);
        if (this.hasMoreResults) {
          this.tryFetchTotalCountInBackground(res);
        }
      }
    } else {
      this.dataSource.data = Array.isArray(res) ? res : [];
      this.currentRemainingCount = this.dataSource.data.length;
      if (this.initialTotalCount === 0) {
        this.initialTotalCount = this.currentRemainingCount;
      }
      this.pageLength = this.initialTotalCount;
      this.isTotalCountPending = false;
      this.hasMoreResults = false;
    }
    const rows = this.dataSource.data;
    if (rows && rows.length > 0) {
      this.lastRowId = rows[rows.length - 1].ID ?? this.lastRowId;
    }
    this.dataSource.sort = this.sort;
    this.canRenderDetails = true;
    this.loading = false;
    console.info('Data rows: ' + this.dataSource.data.length + ', totalCount: ' + this.pageLength);
  }

  private tryFetchTotalCountInBackground(res: any) {
    const uniqId = String(res?.uniqId ?? '').trim();
    if (!uniqId) {
      return;
    }

    this.activeCountUniqId = uniqId;

    if (this.countLookupSub) {
      this.countLookupSub.unsubscribe();
      this.countLookupSub = undefined;
    }

    this.countLookupSub = this.TransactionService.fetchTransactionCountByUniqId(uniqId).subscribe((countRes: any) => {
      if (this.activeCountUniqId !== uniqId) {
        return;
      }

      const resolvedCount = Number(countRes);
      if (!Number.isFinite(resolvedCount)) {
        return;
      }

      this.isTotalCountPending = false;
      this.initialTotalCount = resolvedCount;
      this.currentRemainingCount = resolvedCount;
      this.pageLength = resolvedCount;
      console.info('Resolved async total count for uniqId ' + uniqId + ': ' + resolvedCount);
    });
  }

  getResultCountSummary(): string {
    if (!this.canRenderDetails) {
      return '';
    }

    const loaded = this.dataSource.data?.length ?? 0;

    if (this.isTotalCountPending) {
      const currentPageSize = Number(this.form.controls.rowCnt.value) || this.pageSize || 25;
      const start = loaded > 0 ? (this.currentPageIndex * currentPageSize) + 1 : 0;
      const end = loaded > 0 ? (start + loaded - 1) : 0;
      const moreText = this.hasMoreResults ? ' (more rows available)' : '';
      return loaded > 0
        ? `Showing ${start}-${end} of TBD${moreText}`
        : 'Showing 0 of TBD';
    }

    const initial = this.initialTotalCount;
    const remaining = this.currentRemainingCount;

    if (initial <= 0) {
      return loaded > 0 ? `Showing 1-${loaded}` : '';
    }

    const start = Math.max(initial - remaining + 1, 1);
    const end = loaded > 0 ? (start + loaded - 1) : (start - 1);

    return loaded > 0
      ? `Showing ${start}-${end} of ${initial} (${remaining} remaining)`
      : `Showing 0 of ${initial} (${remaining} remaining)`;
  }

onRowCnt()
      {
        console.info('Set paginator.pageSize: ' + this.form.controls.rowCnt.value)
        this.paginator.pageSize = this.form.controls.rowCnt.value;
}

clearSearch()
    {
      this.canRenderDetails = false;
      this.searchTransaction = false;
      this.initialTotalCount = 0;
      this.currentRemainingCount = 0;
      this.activeFilterChips = [];

      console.info('clearSearch fields');
    }


private createCustomFlds(fldLbl: string): FormGroup {
  return new FormGroup({
    'fld': new FormControl(fldLbl),
    'newFldValue': new FormControl('', Validators.required)
  })
}

private clearCustomFlds() {

  const formArr = this.form.get('additional') as FormArray

  if (formArr.length >= 1) {
      formArr.clear()
  }
}

resetCustomFields(): void {
  const formArr = this.form.get('additional') as FormArray;

  if (formArr.length >= 1) {
    for (let i = 0; i < formArr.length; i++) {
      const fGrp = formArr.at(i) as FormGroup;
      fGrp.controls.newFldValue.setValue('');
      fGrp.controls.newFldValue.markAsPristine();
      fGrp.controls.newFldValue.markAsUntouched();
    }
  }

  this.additionalSearchStr = '';
  this.staticSearchStr = '';
  this.fileName = '';
  this.requestId = '';
}

hasCustomFieldContent(): boolean {
  const formArr = this.form.get('additional') as FormArray;

  if (!formArr || formArr.length === 0) {
    return false;
  }

  for (let i = 0; i < formArr.length; i++) {
    const fGrp = formArr.at(i) as FormGroup;
    const fieldValue = fGrp.controls.newFldValue.value;
    if (fieldValue && String(fieldValue).trim() !== '') {
      return true;
    }
  }

  return false;
}

private updateCustomFlds() {

  const formArr = this.form.get('additional') as FormArray


  if (formArr.length >= 1) {
    for(let i=0;i< formArr.length;i++)
    {
      let fGrp = formArr.at(i) as FormGroup



      for (let [ind, val] of this.transSearchStructArr.entries()) {

        console.info("Search values: " + ind + ": " + val.key + ", " + val.label + ", " + val.transactionCode +", " + this.form.controls.transType.value )

        if(fGrp.controls.fld.value === val.label && val.key === 'FileName')
          {
            fGrp.controls.newFldValue.setValue(this.fileName.replaceAll("'", ""));
            console.info("transSearchStructArr updateCustomFlds: " + ind + ": " + val.key + ", " + fGrp.controls.newFldValue.value)
          }
      };



    }
  }

  }

private readCustomFlds() {

  const formArr = this.form.get('additional') as FormArray

  if (formArr.length >= 1) {
    for(let i=0;i< formArr.length;i++)
    {
      let fGrp = formArr.at(i) as FormGroup
       console.info("readCustomFlds: " + fGrp.controls.fld.value +"= " + fGrp.controls.newFldValue.value)
    }
  }
  console.info("Added to Additional search: " + formArr.length)

}

transactionChange(evt: any)
{

  this.dataTableLabel = [];
  this.dataTableKey = [];
  this.selectedItems = [];
  this.searchColumns =[];
  this.selDropdownList= [];

  this.allDropdownList= [];
  var allTempArr= [];
  this.dataSource.data = [];
  console.info("In transactionChange: currentTransType: " + this.formFields.currentTransType)

  // Preserve additionalSearchStr (filename filter) instead of clearing it
  const preservedAdditionalSearch = this.additionalSearchStr;

  if(this.form.controls.transType.value !== this.formFields.currentTransType &&
    this.form.controls.mode.value !== this.formFields.mode)
  {
    this.clearSearch();
  }
  this.formFields.currentTransType = this.form.controls.transType.value;
  this.formFields.mode = this.form.controls.mode.value;

  // Restore additionalSearchStr after cleanup
  this.additionalSearchStr = preservedAdditionalSearch;

  this.readCustomFlds();

  this.clearCustomFlds();

  var tranType:string = this.form.controls.transType.value
  console.info("Search " + tranType + " in transactionsFields " + this.transactionsFields.length)
  if (tranType.startsWith("83") || tranType === "277CA")
  {
    console.info("Change Mode to Batch for 83x, 277CA")
    this.form.controls.mode.setValue("Batch")
    this.showMode = false;

  }
  else
  {
     this.showMode = true;
  }
  if (tranType.startsWith("999") || tranType === "TA1")
    {
      console.info("Change Mode to Batch for 83x, 277CA")
      this.form.controls.direction.enable();
      this.showDirection = true;
    }
    else
    {
      this.form.controls.direction.disable();
      this.showDirection = false;
    }

  for (var col of this.transactionsFields)
  {

    if ( col.transactionCode === this.form.controls.transType.value)
    {
      allTempArr.push({item_id:col.key, item_text:col.label});
      this.searchColumns.push(col);
    }
  }
  console.info("searchColumns.count: " + this.searchColumns.length)

  this.allDropdownList = allTempArr;
  var tempArr = [];


  if(this.usrDisplayColumns.length > 0)
  {
    console.info("Check usrDisplayColumns: " + this.usrDisplayColumns.length +', allDropdownList #: ' + this.allDropdownList.length);
    console.info("Get Lables for transType: " + this.form.controls.transType.value + ', Mode: ' + this.form.controls.mode.value)

    this.usrDisplayColumns.sort((a,b) => a.Order > b.Order ? 1:-1)

    for (var disp of this.usrDisplayColumns)
    {

      for (var col of this.transactionsFields)
      {

        if ( disp.TransactionCode === this.form.controls.transType.value
          && disp.key === col.key && disp.Mode === this.form.controls.mode.value)
        {
          var selInd = this.allDropdownListFind(col.label);
          // console.info("Find: " + col.label + 'in allDropdownList #: ' + this.allDropdownList.length)
          if(selInd !== -1)
          {
            console.info(disp.TransactionCode + " PUSH User selected column: " + disp.Order + " key: " + disp.key + "===" + col.key +", selInd: " + selInd )
            tempArr.push({item_id:selInd, item_text:col.label});

            break;
          }
        }
      }
    }
    this.selDropdownList =  tempArr;
  }
  if(tempArr.length === 0) // Nothing from User display columns
  {
    console.info("Nothing from User display columns for: " + this.form.controls.transType.value)
    this.searchColumns = [];
    this.allDropdownList = [];
    var tempArr2 = [];
    for (var col of this.transactionsFields)
    {


      if ( col.transactionCode === this.form.controls.transType.value)
      {
          console.info(col.transactionCode + " PUSH " + col.key)

          tempArr.push({item_id:col.key, item_text:col.label});
          tempArr2.push({item_id:col.key, item_text:col.label});
          this.searchColumns.push(col);
      }
    }
    this.selDropdownList =  tempArr;
    this.allDropdownList = tempArr2;
  }

  for (var item of this.selDropdownList)
  {
    // console.info("selDropdownList key: " + item.item_id +", val: " +item.item_text )
      this.dataTableLabel.push(item.item_text);
      this.dataTableKey.push(item.item_id);
      this.selectedItems.push({key:item.item_id, label:item.item_text})
  }


  console.info("allDropdownList #: " + this.allDropdownList.length);
  console.info("Display columns #: " + this.selDropdownList.length);
  console.info("All search Columns #: " + this.searchColumns.length);
  console.info("User search Columns #: " + this.usrSearchColumns.length);

  console.info('Add search group')
  const formArr = this.form.get('additional') as FormArray

  this.transSearchStructArr =[];

  this.usrSearchColumns.forEach(element => {
    if(element.TransactionCode === this.form.controls.transType.value && element.Mode === this.form.controls.mode.value)
    {
        for (let tran of this.transactionsFields){
        {
          if(tran.key == element.key && tran.transactionCode === this.form.controls.transType.value)
          {
            console.info("Push transSearchStructArr: " + tran.label + ": " + element.key +", " + element.TransactionCode +", " + element.Mode);
            formArr.push(this.createCustomFlds(tran.label));
            this.transSearchStructArr.push({label: tran.label, key: element.key, transactionCode: element.TransactionCode});
            break;
          }
        }
      }
    }
  });

  // Only call updateCustomFlds and onSearchTransactions if we're not handling additionalSearch
  // (additionalSearch will be handled by handleCustomFieldsAndSearch in ngOnInit)
  if (!this.additionalSearchStr || this.additionalSearchStr.trim().length === 0) {
    this.updateCustomFlds();
    this.onSearchTransactions();
  }


}


allDropdownListFind(label:string)
{
  for(var val of this.allDropdownList)
  {
    if(val.item_text === label)
    {
      // console.info("allDropdownListFind: " + val.item_id);
      return val.item_id
    }
  }
  return -1;
}

onStDateChange(event: Event)
{

  // Get the new input value
  const newValue = (event.target as HTMLInputElement).value;
  // Perform actions based on the new value
  this.formFields.startDate = newValue;
  this.formFields.dateTimeChangedByUser = true;
  this.resetQueryParamSearchValues('start date changed');
  console.log('Input value changed:', newValue +", " + this.formFields.startDate);
}

onStTimeChange(event: Event)
{

  // Get the new input value
  const newValue = (event.target as HTMLInputElement).value;
  // Perform actions based on the new value
  this.formFields.startTm = newValue;
  this.formFields.dateTimeChangedByUser = true;
  this.resetQueryParamSearchValues('start time changed');
  console.log('Input value changed:', newValue +", " + this.formFields.startTm);
}

onEndDateChange(event: Event)
{

  // Get the new input value
  const newValue = (event.target as HTMLInputElement).value;
  // Perform actions based on the new value
  this.formFields.endDate = newValue;
  this.formFields.dateTimeChangedByUser = true;
  this.resetQueryParamSearchValues('end date changed');
  console.log('Input value changed:', newValue +", " + this.formFields.endDate);
}

onEndTimeChange(event: Event)
{

  // Get the new input value
  const newValue = (event.target as HTMLInputElement).value;
  // Perform actions based on the new value
  this.formFields.endTm = newValue;
  this.formFields.dateTimeChangedByUser = true;
  this.resetQueryParamSearchValues('end time changed');
  console.log('Input value changed:', newValue +", " + this.formFields.endTm);
}

exportData()
{
  let fileName = "DataExport-" + this.formFields.currentTransType   + "-" + this.formFields.startDate + "To" + this.formFields.endDate + ".csv"
  let data = ""


  this.dataTableLabel.forEach(element => {

    if (element.indexOf(",") >= 0)
    {
      data +='"' + element + '",';
    }
    else
    {
      data +=element + ",";
    }
  });
  data += "\n";
  console.info("file header: " + data);

  this.dataSource.data.forEach(element => {
    this.dataTableKey.forEach(col => {

      let elementValue:string = element[col].toString();

      console.info("element: " + elementValue);

     if (elementValue !== null && elementValue !== '' && elementValue.indexOf(",") >= 0)
    {
      data +='"' + elementValue + '",';
    }
    else
    {
      data += elementValue + ",";
    }

    });
    data += "\n";
  });

  let param: string[] = [ data, fileName];
  const dialogRef = this.dialog.open(Modalx12Component, {
    width: '1700px',
    data: param
  });

}

// Handle right click

onContextMenu(event: MouseEvent, row:any, ind: number) {
  event.preventDefault();

  console.log( ind +'. Row clicked: ' + row.ID +", " + row.FileName);

  if (row.Status === 'Processed')
  {
        if(this.rightClickMenu.indexOf('View WorkFlow') >= 0)
     {
          console.log('Remove View WorkFlow from rightClickMenu: ' + this.rightClickMenu.indexOf('View WorkFlow') );
          this.rightClickMenu.splice(this.rightClickMenu.indexOf('View WorkFlow'),1);
     }
  }
  else
  {
       if(this.rightClickMenu.indexOf('View WorkFlow') < 0)
     {
          this.rightClickMenu.push('View WorkFlow');
     }
  }


  this.contextMenuPosition.x = event.clientX + 'px';
  this.contextMenuPosition.y = event.clientY + 'px';
  const clmNum = (
    row?.ClaimId
    ?? row?.ClaimSubmitterId
    ?? row?.PatientControlNumber
    ?? row?.ClaimControlNumber
    ?? row?.ClmNum
    ?? ''
  ).toString().trim();
  const rawX12DataParentId = (
    row?.X12DataParentId
    ?? row?.x12DataParentId
    ?? row?.ParentId
    ?? row?.X12ParentId
    ?? ''
  ).toString().trim();
  const x12DataParentId = this.normalizeX12DataParentId(rawX12DataParentId);
  console.info('[Transaction] Context menu row payload', {
    rowId: row?.ID,
    status: row?.Status,
    sessionId: row?.SessionID,
    clmNum,
    x12DataParentId
  });
  let item: Item ={ID: row.ID, rowId: ind, sessionId: row.SessionID, status: row.Status, clmNum, x12DataParentId};
  this.contextMenu.menuData = { 'item': item };
  this.contextMenu.menu.focusFirstItem('mouse');
  this.contextMenu.openMenu();
}


  handleContextMenu(item: Item, menu: string)  {
    console.log('Click on Action 2 ' + item.ID + ", " + menu);
    this.transUserFlds = "";
    this.paramsList.forEach(val => {
      this.transUserFlds += val + ";";
    });
    const jsonString = JSON.stringify(this.formFields);
    if (menu === 'View the Claim as a Full X12') {
      const currentTransType = (this.form.controls.transType.value || '').toString().trim();
      const isFullX12Supported = this.isFullX12SupportedForCurrentTransactionType();

      if (!isFullX12Supported) {
        const title = 'Full X12 for CLM';
        const param: string[] = ['No Implemented', 'NA', title];
        console.info('[Transaction] View the Claim as a Full X12 is not implemented for transaction type', {
          transactionType: currentTransType,
          transactionId: item.ID
        });
        this.dialog.open(Modalx12Component, {
          width: '1700px',
          data: param
        });
        return;
      }

      const clmNum = (item.clmNum || '').toString().trim();
      const x12DataParentId = (item.x12DataParentId || '').toString().trim();
      console.info('[Transaction] View the Claim as a Full X12 clicked', {
        transactionId: item.ID,
        mode: this.form.controls.mode.value,
        transactionType: currentTransType,
        clmNum,
        x12DataParentId
      });

      if (!clmNum || !x12DataParentId) {
        console.warn('[Transaction] Missing required values for GetX12ForClm', { clmNum, x12DataParentId });
        alert('Claim Number or X12 Data Parent ID is missing for this row.');
        return;
      }

      this.fullX12LoadingRowId = item.ID;
      this.openFullX12LoadingDialog(clmNum, x12DataParentId);
      this.TransactionService.getX12ForClm(this.form.controls.mode.value, clmNum, x12DataParentId)
        .subscribe({
        next: (res: any) => {
          console.info('[Transaction] GetX12ForClm response received', {
            responseType: typeof res,
            hasX12: !!(res?.x12Data || res?.X12 || res?.x12 || res?.value || res?.Data),
            isString: typeof res === 'string'
          });
          const x12Raw =
            (typeof res === 'string' ? res : '')
            || (res?.x12Data || '').toString()
            || (res?.X12 || '').toString()
            || (res?.x12 || '').toString()
            || (res?.value || '').toString()
            || (res?.Data || '').toString();

          if (!x12Raw || x12Raw.trim().length === 0) {
            console.warn('[Transaction] GetX12ForClm returned empty X12 payload', {
              transactionId: item.ID,
              clmNum,
              x12DataParentId
            });
            this.fullX12LoadingRowId = null;
            this.closeFullX12LoadingDialog();
            alert('No X12 data found for this claim.');
            return;
          }

          this.openFullX12Modal(clmNum, x12DataParentId, x12Raw);
          this.fullX12LoadingRowId = null;
          this.closeFullX12LoadingDialog();
        },
        error: (errorRes) => {
          console.error('Error fetching full X12 for claim', errorRes);
          console.error('[Transaction] GetX12ForClm failed', {
            transactionId: item.ID,
            clmNum,
            x12DataParentId,
            error: errorRes
          });
          this.fullX12LoadingRowId = null;
          this.closeFullX12LoadingDialog();
          alert('Error fetching full X12 for claim.');
        }
      });
    } else if (menu === 'View WorkFlow') {
      console.log('Item: ' + item.ID + ", " + item.sessionId);
      this.storageService.removeItem("currentTab");
      this.storageService.setItem("currentTab", "Work Flow");
      const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
      const normalizedBase = baseHref.endsWith('/') ? baseHref.slice(0, -1) : baseHref;
      const query = new URLSearchParams();
      query.set('TransId', String(item.ID));
      query.set('sessionID', item.sessionId || '');
      query.set('Status', item.status || '');
      query.set('mode', this.formFields.mode || '');
      query.set('TransactionType', this.formFields.currentTransType || '');
      const url = `${normalizedBase}/workflow/rdpValidationErrors?${query.toString()}`;
      console.log("Details in new tab URL: " + url);
      const newTab = window.open(url, '_blank');
      if (newTab) {
        newTab.opener = null;
      }
    } else if (menu === 'View the details in Same Window') {
      this.transUserFlds += ";sameWindow::true";
      this.router.navigate(["/transaction/transaction-details/"],
        {
          queryParams: {
            ID: item.ID,
            'transConfig': jsonString,
            'transaction': this.form.controls.transType.value,
            'sessionID': item.sessionId,
            'Status': item.status,
            'additionalSearch': this.staticSearchStr,
            'searchTypeString': this.transUserFlds
          }
        }
      );
    } else {
      this.transUserFlds += ";sameWindow::false";
      const jsonString = JSON.stringify(this.formFields);
      const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
      const normalizedBase = baseHref.endsWith('/') ? baseHref.slice(0, -1) : baseHref;
      const query = new URLSearchParams();
      query.set('ID', String(item.ID));
      query.set('transConfig', jsonString);
      query.set('transaction', this.form.controls.transType.value);
      query.set('mode', this.form.controls.mode.value);
      query.set('sessionID', item.sessionId || '');
      query.set('Status', item.status || '');
      query.set('additionalSearch', this.staticSearchStr || '');
      query.set('searchTypeString', this.transUserFlds || '');
      query.set('openDetails', 'true');
      const targetUrl = `${normalizedBase}/transaction/transaction-details?${query.toString()}`;
      console.log("Details in new tab URL: " + targetUrl);
      const newTab = window.open(targetUrl, '_blank');
      if (newTab) {
        newTab.opener = null;
      }
    }
  }

  private isFullX12SupportedForCurrentTransactionType(): boolean {
    const currentTransType = (this.form?.controls?.transType?.value || '').toString().trim();
    return currentTransType === '837I' || currentTransType === '837P' || currentTransType === '837D';
  }

  private openFullX12Modal(clmNum: string, x12DataParentId: string, x12Raw: string): void {
    const hasExistingLinefeeds = /\r|\n/.test(x12Raw);
    const formattedX12 = hasExistingLinefeeds ? x12Raw : x12Raw.replaceAll('~', '~\n');
    const title = 'Full X12 for CLM: ' + clmNum + ', Parent ID: ' + x12DataParentId;
    const saveFileName = ('Full-X12-CLM-' + clmNum + '-Parent-' + x12DataParentId + '.txt')
      .replace(/[\\/:*?"<>|\s]+/g, '_');
    const param: string[] = [formattedX12, saveFileName, title];
    console.info('[Transaction] Opening Full X12 modal', {
      title,
      x12Length: x12Raw.length,
      saveFileName,
      hasExistingLinefeeds
    });

    this.dialog.open(Modalx12Component, {
      width: '1700px',
      data: param
    });
  }

  private openFullX12LoadingDialog(clmNum: string, x12DataParentId: string): void {
    this.closeFullX12LoadingDialog();
    this.fullX12LoadingDialogRef = this.dialog.open(X12LoadingDialogComponent, {
      width: '520px',
      disableClose: true,
      data: {
        title: 'Loading Full X12',
        message: 'Creating X12 for CLM ' + clmNum + ' from Parent ID: ' + x12DataParentId
      }
    });
  }

  private closeFullX12LoadingDialog(): void {
    if (this.fullX12LoadingDialogRef) {
      this.fullX12LoadingDialogRef.close();
      this.fullX12LoadingDialogRef = null;
    }
  }

  private normalizeX12DataParentId(rawParentId: string): string {
    const value = (rawParentId || '').toString().trim();
    if (!value) {
      return '';
    }

    const numericPrefixMatch = value.match(/^(\d+):\d+$/);
    if (numericPrefixMatch && numericPrefixMatch[1]) {
      return numericPrefixMatch[1];
    }

    return value;
  }

  isContextMenuItemDisabled(menu: string): boolean {
    if (menu === 'View the Claim as a Full X12') {
      return !this.isFullX12SupportedForCurrentTransactionType();
    }
    return false;
  }

  getContextMenuItemTooltip(menu: string): string {
    if (menu === 'View the Claim as a Full X12' && !this.isFullX12SupportedForCurrentTransactionType()) {
      return 'Available only for 837I, 837P, and 837D';
    }
    return '';
  }


applyFilter(event: Event) {
  const filterValue = (event.target as HTMLInputElement).value;
  this.dataSource.filter = filterValue.trim().toLowerCase();

  if (this.dataSource.paginator) {
    this.dataSource.paginator.firstPage();
  }
}

onPaginateChange(event: any)
  {
    console.log('onPaginateChange: ' + event.pageIndex + ', pageSize: ' + event.pageSize);

    this.dataPaginator.pageIndex = event.pageIndex;
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.currentPageIndex = event.pageIndex;
    this.startX12Id = this.lastRowId;
    this.form.controls.rowCnt.setValue(String(event.pageSize), { emitEvent: false });
    this.onSearchTransactions(false);

  }


}

export interface Item {
  ID: number;
  rowId: number;
  sessionId: string;
  status?: string;
  clmNum?: string;
  x12DataParentId?: string;
}

export interface customSearchStruct {
  key: string;
  label: string;
  transactionCode: string;
}

