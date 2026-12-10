import { Pipe, PipeTransform } from '@angular/core';
import { formatR } from '@shared/utils/number-format';

/** Hiển thị bội số R có dấu (+1.20R); giá trị thiếu hiện "—". */
@Pipe({ name: 'tbFormatR', standalone: false })
export class FormatRPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatR(value);
  }
}
