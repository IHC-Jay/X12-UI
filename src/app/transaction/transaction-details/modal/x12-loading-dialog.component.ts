import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-x12-loading-dialog',
  templateUrl: './x12-loading-dialog.component.html',
  styleUrls: ['./x12-loading-dialog.component.css'],
  standalone: false
})
export class X12LoadingDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<X12LoadingDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { title?: string; message?: string }
  ) {}
}
