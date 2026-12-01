import { Injectable } from '@angular/core';
import { Component, Input } from '@angular/core';

@Injectable()
export class ModalHelperService {

  @Input() fileContent: any;

  isAllSelected(selection, dataSource) {

    return true;
  }

  masterToggle(selection, dataSource) {
    this.isAllSelected(selection, dataSource)
    ? selection.clear()
    : dataSource.data.forEach(row => selection.select(row));
  }

  filter() {
    console.log('filtering ....');
  }

  sort() {
    console.log('sorting ....');
  }

  async save(x12Data, fileName) {
    console.log('Saving....');

    const content = x12Data;
    const contentType = 'text/plain;charset=utf-8';
    const suggestedName = (fileName || 'x12-data.txt').toString();

    const browserWindow = window as any;
    if (typeof browserWindow.showSaveFilePicker === 'function') {
      try {
        const fileHandle = await browserWindow.showSaveFilePicker({
          suggestedName,
          startIn: 'downloads',
          types: [
            {
              description: 'Text Files',
              accept: {
                'text/plain': ['.txt']
              }
            }
          ]
        });

        const writable = await fileHandle.createWritable();
        await writable.write(new Blob([content], { type: contentType }));
        await writable.close();
        return;
      } catch (error: any) {
        if (error?.name === 'AbortError') {
          return;
        }
        console.warn('showSaveFilePicker failed, falling back to default browser download', error);
      }
    }

    const a = document.createElement('a');
    const file = new Blob([content], { type: contentType });
    const objectUrl = URL.createObjectURL(file);
    a.href = objectUrl;
    a.download = suggestedName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }


}
