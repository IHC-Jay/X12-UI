import { Component, OnInit,Input, OnDestroy } from '@angular/core';
import { CommonModule } from "@angular/common";

import { transition } from '@angular/animations';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { first } from 'rxjs/operators';
import { TransRestServiceComponent } from '../../services/transrest-service.component';
import { KwRestServiceComponent } from '../../services/kwrest-service.component';
import { TpRestServiceComponent } from '../../services/tprest-service.component';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { Modalx12Component } from './modal/modal-x12.component';
import { SharedDetailDialogComponent } from '../../shared-detail-dialog/shared-detail-dialog.component';
import { DialogRef } from '@angular/cdk/dialog';
import { StorageService } from '../../services/storage.service';
import { environment } from '../../../environments/environment';
import e from 'express';

@Component({
    selector: 'app-transaction-details',
    templateUrl: './transaction-details.component.html',
    styleUrls: ['./transaction-details.component.css'],
    standalone: false
})
export class TransactionDetailComponent implements OnDestroy {

  canRenderDetails: boolean = false;
  prevWindow: boolean = false;
  displayedColumns = [];
  mode:string = "RealTime";
  org:string = `${environment.org}`;

  dataSource = new MatTableDataSource<any>();

  sub:any;
  ID:string;
  X12DataParentId:string;
  ak1CtrlNum:string;
  ak1ver:string;
  additionalSearchStr:string;
  transConfigJsonString:string;
  searchTypeString:string;
  transaction:string;
  sessionID:string = '';
  status:string = '';
  x12Data:string;
  fileName = "TEST";

  constructor(
    private TransactionService: TransRestServiceComponent,
    private KeywordsService: KwRestServiceComponent,
    private TpService: TpRestServiceComponent,
    private formBuilder: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    public dialog: MatDialog,
    private storage: StorageService
  )
  {

  }

  openRelatedKeywordModel(): void {
    const traceNumber = (this.dataSource.data[0]?.ClearinghouseTraceNumber || '').toString().trim();
    const sessionId = (this.sessionID || this.dataSource.data[0]?.SessionID || '').toString().trim();
    const claimId = (this.dataSource.data[0]?.ClaimId || '').toString().trim();

    const andConditions: string[] = [];
    if (traceNumber) {
      andConditions.push(`ClearinghouseTraceNumber='${traceNumber.replaceAll("'", "''")}'`);
    }

    if (sessionId) {
      andConditions.push(`SessionID='${sessionId.replaceAll("'", "''")}'`);
    }

    if (claimId) {
      andConditions.push(`PatientControlNumber='${claimId.replaceAll("'", "''")}'`);
    }

    if (andConditions.length === 0) {
      alert('Neither ClearinghouseTraceNumber nor ClaimId found for this transaction.');
      return;
    }

    const whereClause = andConditions.join(' AND ');

    const paramsList: string[] = [
      `addSql::${whereClause}`,
      'pageIndex::0',
      'pageSize::1'
    ];

    console.info('[TransactionDetail] Looking up related keyword', { traceNumber, sessionId, claimId });
    this.KeywordsService.fetchKeywords(paramsList).subscribe({
      next: (res: any) => {
        const row = Array.isArray(res?.Items) ? res.Items[0] : null;
        if (!row) {
          alert(`Related keyword not found. where: ${whereClause}`);
          return;
        }
        this.dialog.open(SharedDetailDialogComponent, {
          width: '1300px',
          maxWidth: '95vw',
          data: {
            title: `Related Keyword${traceNumber ? ' - ClearinghouseTraceNumber=' + traceNumber : ''}${sessionId ? ' SessionID=' + sessionId : ''}${claimId ? ' ClaimId=' + claimId : ''}`,
            record: row
          }
        });
      },
      error: (err) => {
        console.error('[TransactionDetail] Related keyword lookup failed', err);
        alert('Error looking up related keyword.');
      }
    });
  }

  ngOnInit() {
    this.sub = this.route.queryParams.subscribe(params => {
      this.ID = '' + params['ID'] || '0';
      this.transaction = '' + params['transaction'] || '0';
      this.additionalSearchStr = params['additionalSearch'];
      this.searchTypeString = params['searchTypeString'];
      this.mode = params['mode'];
      this.sessionID = params['sessionID'] || params['SessionID'] || params['SessionId'] || '';
      this.status = params['Status'] || params['status'] || '';
      this.transConfigJsonString = params['transConfig'];
      if (!this.status) {
        this.status = this.extractSearchParam(this.searchTypeString, 'status');
      }
      console.log('Query params ID: ', this.ID + ', trans: ' + this.transaction + ", additionalSearch: " + this.additionalSearchStr + ", searchTypeString: " + this.searchTypeString);
      if (this.mode != "" && this.searchTypeString.indexOf("Batch") > 0) {
        this.mode = "Batch";
      }
      else {
        this.mode = "RealTime";
      }
      this.prevWindow = (this.searchTypeString.indexOf("sameWindow::true") > 1);
    });
    console.info('[TransactionDetail] Calling fetchTransactionFields', {
      mode: this.mode,
      transaction: this.transaction,
      ID: this.ID,
      sessionID: this.sessionID,
      status: this.status,
      searchTypeString: this.searchTypeString
    });
    this.TransactionService.fetchTransactionFields().subscribe((res: any) => {
      this.displayedColumns = [];
      for (var item of res) {
        if (
          ((Number.isNaN(item.TransactionCode) === false) && (item.TransactionCode === this.transaction)) ||
          ((Number.isNaN(item.TransactionCode) === true) && Number.parseInt(item.TransactionCode) === Number.parseInt(this.transaction)) ||
          Number.parseInt(item.TransactionCode) == 1
        ) {
          this.displayedColumns.push({ key: item.Key, type: item.Type, label: item.TransactionLabel, transactionCode: item.TransactionCode });
        }
      }
      this.displayedColumns = this.orderColumnsWithX12Last(this.displayedColumns);
      console.log(this.transaction + '- Display columns: ' + this.displayedColumns.length);
      let paramsList: string[] = [];
      paramsList.push("ID::" + this.ID);
      paramsList.push("pageIndex::0");
      paramsList.push("pageSize::1");
      console.info('[TransactionDetail] Before fetchTransactionDetailData', {
        transaction: this.transaction,
        mode: this.mode,
        paramsList
      });
      this.fetchTransactionDetailData(this.transaction, this.mode, paramsList);
    });
  }

  private isX12DataField(item: any): boolean {
    const label = (item?.label || '').toString().trim().toLowerCase();
    const key = (item?.key || '').toString().trim().toLowerCase();
    return label === 'x12 data' || key === 'x12data';
  }

  private orderColumnsWithX12Last(columns: any[]): any[] {
    if (!Array.isArray(columns) || columns.length === 0) {
      return columns;
    }

    const nonX12 = columns.filter(col => !this.isX12DataField(col));
    const x12 = columns.filter(col => this.isX12DataField(col));
    return [...nonX12, ...x12];
  }

  getX12DataColumn(): any | undefined {
    return this.displayedColumns.find(col => this.isX12DataField(col));
  }

  getNonX12Columns(): any[] {
    return this.displayedColumns.filter(col => !this.isX12DataField(col));
  }

  ngOnDestroy(): void {
    if (this.sub) {
      this.sub.unsubscribe();
    }
  }

  private extractSearchParam(paramStr: string, key: string): string {
    if (!paramStr) return '';
    const start = paramStr.indexOf(`${key}::`);
    if (start < 0) return '';
    const valueStart = start + key.length + 2;
    const end = paramStr.indexOf(';', valueStart);
    return end >= 0 ? paramStr.substring(valueStart, end) : paramStr.substring(valueStart);
  }

  private formatX12ForDisplay(rawX12: string): string {
    const x12Value = (rawX12 || '').toString();
    if (!x12Value) {
      return x12Value;
    }

    if (x12Value.startsWith('ISA') && x12Value.length > 105) {
      const segmentTerminator = x12Value.charAt(105);
      if (segmentTerminator) {
        return x12Value.replaceAll(segmentTerminator, segmentTerminator + "\n");
      }
    }

    return x12Value.replaceAll('~', '~\n');
  }

  // --- Refactored fetch logic for ngOnInit ---
  private fetchTransactionDetailData(transaction: string, mode: string, paramsList: string[]) {
    console.info('[TransactionDetail] Dispatching service call', {
      transaction,
      mode,
      paramsList
    });
    const setResult = (res: any) => {
      const rows = (res && !Array.isArray(res) && res.Items !== undefined)
        ? (Array.isArray(res.Items) ? res.Items : [])
        : (Array.isArray(res) ? res : []);
      this.canRenderDetails = true;
      this.dataSource.data = rows;
      if (rows.length > 0) {
        this.X12DataParentId = rows[0].X12DataParentId;
        this.fileName = rows[0].FileName.replace(/^.*[\\\/]/, '');
        if (transaction === '999') {
          this.ak1CtrlNum = rows[0].GroupRespControlNumber;
          this.ak1ver = rows[0].GroupRespVersion;
        }
      }
      if (rows.length > 0) {
        console.log("# of records: " + rows.length + (transaction === '271' ? ", parent Id:" + rows[0].X12DataParentId : ''));
      } else {
        console.log("# of records: 0");
      }
    };
    if (transaction === '270') {
      this.TransactionService.fetchEligibilityRequests(mode, paramsList).subscribe(setResult);
    } else if (transaction === '271') {
      this.TransactionService.fetchEligibilityBenefitResponses(mode, paramsList).subscribe(setResult);
    } else if (transaction.startsWith('837')) {
      this.TransactionService.fetchClaims(mode, paramsList).subscribe(setResult);
    } else if (transaction === '835') {
      this.TransactionService.fetchClaimPayment(mode, paramsList).subscribe(setResult);
    } else if (transaction === '276') {
      this.TransactionService.fetchClaimStatusReq(mode, paramsList).subscribe(setResult);
    } else if (transaction === '277') {
      this.TransactionService.fetchClaimStatusResp(mode, paramsList).subscribe(setResult);
    } else if (transaction.toString() === '277CA') {
      this.TransactionService.fetchClaimAcknowledgment(mode, paramsList).subscribe(setResult);
    } else if (transaction === '999') {
      this.TransactionService.fetchImplementationAcknowledgment(mode, paramsList).subscribe(setResult);
    } else if (transaction === 'TA1') {
      this.TransactionService.fetchTA1(mode, paramsList).subscribe(setResult);
    }
  }


  getSelectedValue(loopnum: number, question:string)
  {

    if (this.dataSource.data[0] !== undefined )
    {
      let jsonStr = JSON.stringify(this.dataSource.data[0]);

            const jsonData = JSON.parse(jsonStr)

            for(var i in jsonData)
            {
              if(i === question)
              {
                var val = jsonData[i];
                // console.info(loopnum + ". getSelectedValue: " + question +'= ' + val);
                if(question === "x12Data" )
                {
                  val = this.formatX12ForDisplay(val);
                  this.x12Data = val;
                }
                else if (val === '')
                {
                  val = '-';
                }

                // console.info("getSelectedValue: " + question +"= " + val);
                return val;
            }
          }
        }
  }

  private getRawSelectedValue(question: string): string {
    if (!this.dataSource.data[0]) {
      return '';
    }

    const rawValue = this.dataSource.data[0][question];
    if (rawValue === undefined || rawValue === null) {
      return '';
    }

    return String(rawValue).trim();
  }

  isLinkIdField(item: any): boolean {
    const label = (item?.label || '').toString().trim().toLowerCase();
    const key = (item?.key || '').toString().trim().toLowerCase();
    return label === 'linkid' || key === 'linkid';
  }

  hasLinkIdValue(fieldKey: string): boolean {
    return this.getRawSelectedValue(fieldKey) !== '';
  }

  openWorkflowForMissingLinkId(): void {
    const transactionId = (this.ID || '').toString().trim();
    const sessionId = (this.sessionID || this.dataSource.data[0]?.SessionID || '').toString().trim();

    if (!transactionId && !sessionId) {
      alert('Unable to open workflow: transaction/session context is missing.');
      return;
    }

    const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
    const normalizedBase = baseHref.endsWith('/') ? baseHref.slice(0, -1) : baseHref;
    const query = new URLSearchParams();
    query.set('TransId', transactionId);
    query.set('sessionID', sessionId);
    query.set('Status', this.status || '');
    query.set('mode', this.mode || '');
    query.set('TransactionType', this.transaction || '');
    const url = `${normalizedBase}/workflow/rdpValidationErrors?${query.toString()}`;

    console.info('[TransactionDetail] Missing LinkId. Opening workflow URL:', {
      transactionId,
      sessionId,
      status: this.status,
      mode: this.mode,
      transactionType: this.transaction,
      url
    });

    const newTab = window.open(url, '_blank');
    if (newTab) {
      newTab.opener = null;
    }
  }

  openTpLinkByLinkId(fieldKey: string): void {
    const linkId = this.getRawSelectedValue(fieldKey);
    if (!linkId) {
      alert('LinkId is empty for this record.');
      return;
    }

    this.TpService.fetchTpLink(linkId)
      .pipe(first())
      .subscribe({
        next: (res: any) => {
          const direction = (res?.Direction || '').toString().trim();
          const isaSenderId = (res?.IsaSenderId || '').toString().trim();
          const isaReceiverId = (res?.IsaReceiverId || '').toString().trim();
          const parentTpId = (res?.ParentTpId || '').toString().trim();

          const isInbound = /^in/i.test(direction);
          const tpId = isInbound
            ? (isaSenderId || isaReceiverId || parentTpId)
            : (isaReceiverId || isaSenderId || parentTpId);

          if (!tpId) {
            alert('Unable to resolve TP ID for LinkId: ' + linkId);
            return;
          }

          const tpName = (res?.TpName || res?.TPName || tpId).toString();
          const query = new URLSearchParams();
          query.set('tpName', tpName);
          query.set('tpLink', linkId);
          const encodedTpId = encodeURIComponent(tpId);
          const routeUrl = `/TradingPartners/tpIds/tp-links/add-edit/tp-edit/${encodedTpId}?${query.toString()}`;

          console.info('[TransactionDetail] LinkId route params', {
            tpId,
            tpName,
            tpLink: linkId,
            direction
          });

          const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
          const normalizedBase = (() => {
            const trimmed = baseHref.replace(/\/+$/, '');
            if (!trimmed || trimmed === '.') {
              return '';
            }
            return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
          })();
          const appRelativeUrl = normalizedBase ? `${normalizedBase}${routeUrl}` : routeUrl;
          const targetUrl = new URL(appRelativeUrl, window.location.origin).toString();
          console.info('[TransactionDetail] LinkId targetUrl:', targetUrl);

          const currentUser = sessionStorage.getItem('currentUser');
          if (currentUser) {
            localStorage.setItem('currentUser', currentUser);
          }

          const newTab = window.open(targetUrl, '_blank');
          if (newTab) {
            newTab.opener = null;
          }
        },
        error: (err) => {
          console.error('[TransactionDetail] Failed to fetch TP Link details', err);
          alert('Unable to fetch TP Link details for LinkId: ' + linkId);
        }
      });
  }

  toTransactions()
  {

      console.log('To Transactions: ' + this.transaction + "/" + this.additionalSearchStr);
      this.router.navigate(["/transaction/"],
      // {queryParams: { trans: this.transaction, 'search':  this.searchStr } }
      {
        queryParams: { transaction: this.transaction,
          'additionalSearch': this.additionalSearchStr,
          'searchTypeString': this.searchTypeString, 'transConfig': this.transConfigJsonString}
    }

       );
  }

  openX12Modal(): void {
    console.info("openX12Modal: " + this.X12DataParentId + ", " + this.transaction);

    const openInX12Viewer = (fileName: string) => {
      this.storage.removeItem('x12ViewerSeed');
      localStorage.removeItem('x12ViewerSeed');
      this.storage.removeItem('currentTab');
      this.storage.setItem('currentTab', 'Utilities');
      const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
      const normalizedBase = baseHref.endsWith('/') ? baseHref.slice(0, -1) : baseHref;
      const query = new URLSearchParams();
      if (this.sessionID) {
        query.set('sessionID', this.sessionID);
      }
      if (this.status) {
        query.set('Status', this.status);
      }
      if (this.mode) {
        query.set('mode', this.mode);
      }
      if (this.transaction) {
        query.set('TransactionType', this.transaction);
      }
      if (this.X12DataParentId) {
        query.set('x12DataId', this.X12DataParentId);
      }
      if (this.searchTypeString) {
        query.set('searchTypeString', this.searchTypeString);
      }
      if (fileName) {
        query.set('FileName', fileName);
      }
      const queryString = query.toString();
      const targetUrl = `${normalizedBase}/x12-viewer${queryString ? '?' + queryString : ''}`;
      const newTab = window.open(targetUrl, '_blank');
      if (newTab) {
        newTab.opener = null;
      }
    };

    this.canRenderDetails = true;
    openInX12Viewer(this.fileName || 'X12.txt');

  }

  openRelatedTransactionModel(): void {

    console.log(" fetchGetRelatedTransaction: " + this.transaction +", " + this.dataSource.data[0].GroupControlNumber)

    const currentRow = this.dataSource.data[0] || {};
    let tranType = this.transaction;
    let grpNum = currentRow.GroupControlNumber;
    let transRespControlNumber = '';
    if(this.transaction === '999')
    {
      console.log(" fetchGetRelatedTransaction: " + this.ak1CtrlNum +", " +  this.ak1ver);
      tranType = this.ak1ver;
      grpNum =  this.ak1CtrlNum ;

      const transRespColumn = this.displayedColumns.find((col: any) => {
        const label = (col?.label || '').toString().trim().toLowerCase();
        return label === 'transaction resp control number' || label === 'trans resp control number';
      });
      if (transRespColumn?.key) {
        transRespControlNumber = (currentRow[transRespColumn.key] || '').toString().trim();
        console.log(' fetchGetRelatedTransaction TransRespControlNumber key: ' + transRespColumn.key);
      }

      const responseControlCandidates: string[] = [
        'TransRespControlNumber',
        'TransactionRespControlNumber',
        'TransResponseControlNumber',
        'RespControlNumber'
      ];

      for (const candidateKey of responseControlCandidates) {
        const candidateValue = (currentRow[candidateKey] || '').toString().trim();
        if (candidateValue !== '') {
          transRespControlNumber = candidateValue;
          break;
        }
      }

      if (transRespControlNumber === '') {
        const dynamicResponseKey = Object.keys(currentRow).find((key) =>
          /Resp.*ControlNumber/i.test(key) && !/GroupRespControlNumber/i.test(key)
        );
        if (dynamicResponseKey) {
          transRespControlNumber = (currentRow[dynamicResponseKey] || '').toString().trim();
          console.log(' fetchGetRelatedTransaction TransRespControlNumber dynamic key: ' + dynamicResponseKey);
        }
      }

      console.log(' fetchGetRelatedTransaction TransRespControlNumber: ' + transRespControlNumber);
    }
    console.log(" fetchGetRelatedTransaction: " + currentRow.InterchangeControlNumber +"," +
    currentRow.InterchangeReceiverID + "," +
    currentRow.InterchangeSenderID)

    this.TransactionService.fetchGetRelatedTransaction(tranType, grpNum,
      currentRow.InterchangeSenderID,
      currentRow.InterchangeReceiverID,
      currentRow.InterchangeControlNumber, transRespControlNumber, this.searchTypeString

      ).subscribe((res: any) => {
      this.canRenderDetails = true;
      let val = ""
      let fileName = "NA"
      if(this.transaction === '999')
      {
        if (res !== undefined && res && res.tranX12 !== undefined && res.tranX12.length > 0 )
        {
          val = this.formatX12ForDisplay(res.tranX12)
          console.info("Formatted tranX12 for display");
          fileName =  res.FileName.replace(/^.*[\\\/]/, '')
          }
          else{
            val = 'Related item not found';
          }
      }
      else
      {
          if (res !== undefined && res && res.x12Data !== undefined && res.x12Data.length > 0 )
          {
            val = this.formatX12ForDisplay(res.x12Data)
            console.info("Formatted X12 for display");
            fileName =  res.FileName.replace(/^.*[\\\/]/, '')
            }
            else{
              val = 'Related item not found';
            }
      }

        let param: string[] = [ val,  fileName, this.transaction + " X12 Data, ID: " + this.X12DataParentId];
    const dialogRef = this.dialog.open(Modalx12Component, {
      width: '1700px',
      data: param
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('The dialog closed');
    });


  });

  }

  openRelated27xModel(): void {

    console.log(" openRelated27xModel: " + this.transaction +", " + this.dataSource.data[0].GroupControlNumber)

    let tranType = this.transaction;
    let title = ""
    let grpNum = this.dataSource.data[0].GroupControlNumber;

    console.log(" openRelated27xModel: " + this.dataSource.data[0].InterchangeControlNumber +"," +
    this.dataSource.data[0].InterchangeReceiverID + "," +
    this.dataSource.data[0].InterchangeSenderID);
    if (tranType == '270' || tranType == '271')
    {
        this.TransactionService.openRelated2701Model(this.transaction,
          this.dataSource.data[0].TrnRefId, this.dataSource.data[0].SubscriberId,
          this.dataSource.data[0].InterchangeSenderID,
          this.dataSource.data[0].InterchangeReceiverID,
          this.dataSource.data[0].InterchangeControlNumber, this.searchTypeString

          ).subscribe((res: any) => {
          this.canRenderDetails = true;
          let val = ""
          let fileName = "NA"
          if(this.transaction === '271' )
          {
            if (res !== undefined && res && res.ReqX12 !== undefined && res.ReqX12.length > 0 )
            {
              let letter = "~";
              fileName = res.ReqFileName.replace(/^.*[\\\/]/, '')
              val = res.ReqX12.replaceAll(letter, letter + "\n" )

              title = "270 for TRN # " + this.dataSource.data[0].TrnRefId +", Subscriber: " + this.dataSource.data[0].SubscriberId

              console.info("Split ReqX12 with: " + letter);

              }
              else{
                val = 'Related 270 not found';
              }
          }
          else
          {
              if (res !== undefined && res && res.ResX12 !== undefined && res.ResX12.length > 0 )
              {
                let letter = "~";
                fileName = res.ResFileName.replace(/^.*[\\\/]/, '')
                val = res.ResX12.replaceAll(letter, letter + "\n" )
                console.info("Split X12 with: " + letter);
                title = "271 for TRN # " + this.dataSource.data[0].TrnRefId +", Subscriber: " + this.dataSource.data[0].SubscriberId

                }
                else{
                  val = 'Related 271 not found';
                }
          }

            let param: string[] = [ val, fileName, title ];
        const dialogRef = this.dialog.open(Modalx12Component, {
          width: '1700px',
          data: param
        });

        dialogRef.afterClosed().subscribe(result => {
          console.log('The dialog closed');
        });


      });
    }
    else
    {
      this.TransactionService.openRelated2767Model(this.transaction, this.dataSource.data[0].SubscriberId,
        this.dataSource.data[0].BhtId,  this.dataSource.data[0].TrnRefId,
        this.dataSource.data[0].InterchangeSenderID,
        this.dataSource.data[0].InterchangeReceiverID,
        this.dataSource.data[0].InterchangeControlNumber, this.searchTypeString
        ).subscribe((res: any) => {
        this.canRenderDetails = true;
        let val = ""
        let fileName = ""
        let title = ""
        if(this.transaction === '277')
        {
          if (res !== undefined && res && res.ReqX12 !== undefined && res.ReqX12.length > 0 )
          {
            let letter = "~";
            val = res.ReqX12.replaceAll(letter, letter + "\n" )
            fileName = res.ReqFileName.replace(/^.*[\\\/]/, '')
            title = "276 for Batch # " + this.dataSource.data[0].BhtId + ", TRN # " + this.dataSource.data[0].TrnRefId +", Subscriber: " + this.dataSource.data[0].SubscriberId

            console.info(res.ReqFileName + ", Split ReqX12 with: " + letter);

            }
            else{
              val = 'Related 276 not found';
            }
        }
        else
        {
            if (res !== undefined && res && res.ResX12 !== undefined && res.ResX12.length > 0 )
            {
              let letter = "~";
              fileName = res.ResFileName.replace(/^.*[\\\/]/, '')
              val = res.ResX12.replaceAll(letter, letter + "\n" )
              title = "277 for Batch # " + this.dataSource.data[0].BhtId + ", TRN # " + this.dataSource.data[0].TrnRefId +", Subscriber: " + this.dataSource.data[0].SubscriberId

              console.info(res.ResFileName + ", Split X12 with: " + letter);

              }
              else{
                val = 'Related 277 not found';

              }
        }

        let param: string[] = [ val,  fileName, title];
        const dialogRef = this.dialog.open(Modalx12Component, {
            width: '1700px',
            data: param
        });

        dialogRef.afterClosed().subscribe(result => {
          console.log('The dialog closed');
        });


      });
    }

  }
  openRelated83xModel()
  {
    console.log('openRelated83xModel');
    var amt = ""
    var clmId = ""
    if(this.transaction === '835' )
    {
      clmId = this.dataSource.data[0].ClaimSubmitterId
      amt = this.dataSource.data[0].TotalClaimCharge

    }
    else{
      clmId = this.dataSource.data[0].ClaimId
      amt = this.dataSource.data[0].ClaimAmount

    }


    this.TransactionService.openRelated83xModel(this.transaction, clmId, amt).subscribe((res: any) => {
      this.canRenderDetails = true;
      let val = ""
      let fileName = "NA"
      if(this.transaction === '835' )
      {
        if (res !== undefined && res && res.ClmX12 !== undefined && res.ClmX12.length > 0 )
        {
          let letter = "~";
          fileName = res.ClmFileName.replace(/^.*[\\\/]/, '')
          val = res.ClmX12.replaceAll(letter, letter + "\n" )
          console.info("Split X12 with: " + letter);

          }
          else{
            val = 'Related 837 not found';
          }
      }
      else
      {
        if (res !== undefined && res && res.ClmRemX12 !== undefined && res.ClmRemX12.length > 0 )
        {
          let letter = "~";
          fileName = res.ClmRemFileName.replace(/^.*[\\\/]/, '')
          val = res.ClmRemX12.replaceAll(letter, letter + "\n" )
          console.info("Split ClmRemX12 with: " + letter);

          }
          else{
            val = 'Related 835 not found';
          }


      }

        let param: string[] = [ val, fileName, this.transaction + " X12 Data, ID: " + this.X12DataParentId];
    const dialogRef = this.dialog.open(Modalx12Component, {
      width: '1700px',
      data: param
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('The dialog closed');
    });


  });

  }
  openRelated277CAModel()
  {
    console.log('openRelated277CAModel: ' + this.dataSource.data[0].ClaimId);

    var clmId = ""
    var title = ""
    if(this.transaction === '277CA' )
    {
      clmId = this.dataSource.data[0].ClaimStatusId
      title = "837 for Claim: " + clmId
    }
    else{

      clmId = this.dataSource.data[0].ClaimId
      title = "277CA for Claim: " + clmId

    }


    this.TransactionService.openRelatedClaimAckModel(this.transaction, clmId).subscribe((res: any) => {
      this.canRenderDetails = true;
      let val = ""
      let fileName = "NA"
      if(this.transaction === '277CA' )
      {
        if (res !== undefined && res && res.ClmX12 !== undefined && res.ClmX12.length > 0 )
        {
          let letter = "~";
          fileName = res.ClmFileName.replace(/^.*[\\\/]/, '')
          val = res.ClmX12.replaceAll(letter, letter + "\n" )
          console.info("Split ClmX12 with: " + letter);

          }
          else{
            val = 'Related 837 not found';
          }
      }
      else
      {
        if (res !== undefined && res && res.AckX12 !== undefined && res.AckX12.length > 0 )
        {
          let letter = "~";
          fileName = res.AckFileName.replace(/^.*[\\\/]/, '')
          val = res.AckX12.replaceAll(letter, letter + "\n" )
          console.info("Split X12 with: " + letter);

          }
          else{
            val = 'Related 277CA not found';
          }
      }

        let param: string[] = [ val, fileName, title];
    const dialogRef = this.dialog.open(Modalx12Component, {
      width: '1700px',
      data: param
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('The dialog closed');
    });


  });

  }


}
