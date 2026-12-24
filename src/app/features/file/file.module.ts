import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { fileRoutes } from './file.routes';
import { FilesPage } from './pages/files/files.page';
import { FileDetailDrawerComponent } from './pages/files/panels/file-detail-drawer.component';
import { FileUploadDialogComponent } from './pages/files/panels/file-upload-dialog.component';
import { SecretFormDrawerComponent } from './pages/secrets/panels/secret-form-drawer.component';
import { SecretsPage } from './pages/secrets/secrets.page';
import { StorageFormDrawerComponent } from './pages/storages/panels/storage-form-drawer.component';
import { StoragesPage } from './pages/storages/storages.page';

// Selector prefix of this feature: `fl-`.

@NgModule({
  declarations: [
    FilesPage,
    FileDetailDrawerComponent,
    FileUploadDialogComponent,
    StoragesPage,
    StorageFormDrawerComponent,
    SecretsPage,
    SecretFormDrawerComponent,
  ],
  imports: [CommonModule, ReactiveFormsModule, SharedModule, RouterModule.forChild(fileRoutes)],
})
export class FileModule {}
