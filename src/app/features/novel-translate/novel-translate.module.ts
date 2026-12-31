import { BatchProgressComponent } from './pages/novel-detail/panels/batch-progress/batch-progress.component';
import { ReviewProgressComponent } from './pages/novel-detail/panels/review-progress/review-progress.component';
import { ProposalsTabComponent } from './components/proposals-tab/proposals-tab.component';
import { NovelHeroComponent } from './pages/novel-detail/panels/novel-hero/novel-hero.component';
import { ChapterTableComponent } from './pages/novel-detail/panels/chapter-table/chapter-table.component';
import { FormsModule } from '@angular/forms';
import { ReadingToolbarComponent } from './pages/chapter-reading/panels/reading-toolbar/reading-toolbar.component';
import { ReadingIssuesComponent } from './pages/chapter-reading/panels/reading-issues/reading-issues.component';
import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { novelTranslateRoutes } from './novel-translate.routes';
import { NovelListPage } from './pages/novel-list/novel-list.page';
import { AudioSettingsTabComponent } from './components/audio-settings-tab/audio-settings-tab.component';
import { NovelDetailPage } from './pages/novel-detail/novel-detail.page';
import { ChapterReadingPage } from './pages/chapter-reading/chapter-reading.page';
import { SentenceNotesComponent } from './components/sentence-notes/sentence-notes.component';
import { CoverComponent } from './components/cover/cover.component';
import { ProgressComponent } from './components/progress/progress.component';
import { GlossaryTabComponent } from './components/glossary-tab/glossary-tab.component';
import { SelectionBarComponent } from './components/selection-bar/selection-bar.component';
import { TermHistoryComponent } from './components/term-history/term-history.component';
import { GenresTabComponent } from './components/genres-tab/genres-tab.component';
import { StyleTabComponent } from './components/style-tab/style-tab.component';
import { StyleSuggestionComponent } from './components/style-suggestion/style-suggestion.component';
import { AddressTabComponent } from './components/address-tab/address-tab.component';
import { RelationListComponent } from './components/relation-list/relation-list.component';
import { RulesTabComponent } from './components/rules-tab/rules-tab.component';
import { PublishTabComponent } from './components/publish-tab/publish-tab.component';
import { PublicationFormComponent } from './components/publication-form/publication-form.component';
import { PublicationStatusComponent } from './components/publication-status/publication-status.component';
import { SourceSearchPage } from './pages/source-search/source-search.page';
import { RunHistoryComponent } from './pages/novel-detail/panels/run-history/run-history.component';
import { VoiceTabComponent } from './pages/novel-detail/tabs/voice-tab/voice-tab.component';
import { StoryTabComponent } from './pages/novel-detail/tabs/story-tab/story-tab.component';

@NgModule({
  declarations: [
    NovelListPage,
    NovelDetailPage,
    AudioSettingsTabComponent,
    CoverComponent,
    NovelHeroComponent,
    ChapterTableComponent,
    RunHistoryComponent,
    BatchProgressComponent,
    ReviewProgressComponent,
    ProposalsTabComponent,
    ReadingToolbarComponent,
    ReadingIssuesComponent,
    ProgressComponent,
    GlossaryTabComponent,
    SelectionBarComponent,
    TermHistoryComponent,
    GenresTabComponent,
    StyleTabComponent,
    StyleSuggestionComponent,
    AddressTabComponent,
    RelationListComponent,
    RulesTabComponent,
    PublishTabComponent,
    PublicationFormComponent,
    PublicationStatusComponent,
    SourceSearchPage,
    ChapterReadingPage,
    SentenceNotesComponent,
    VoiceTabComponent,
    StoryTabComponent,
  ],
  imports: [FormsModule, CommonModule, SharedModule, RouterModule.forChild(novelTranslateRoutes)],
  // Storybook dựng hai component này từ ngoài module.
  exports: [StyleTabComponent, StyleSuggestionComponent],
})
export class NovelTranslateModule {}
