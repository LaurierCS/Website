/** The feedback slide card, reusing the check-in card preview and its copy/download actions. */
import { SlideCardPanel } from '../checkin/SlideCardPanel';
import { FEEDBACK_LABELS as words } from './feedback-labels';

const FEEDBACK_LINK = `https://${words.cardAddress}`;

export function FeedbackSlideCardPanel() {
  return (
    <SlideCardPanel
      link={FEEDBACK_LINK}
      label={words.cardLabel}
      address={words.cardAddress}
      bottomLine={words.cardBottomLine}
      title={words.cardTitle}
      description={words.cardDescription}
      fileName={words.cardFileName}
      emptyText=""
      copyButtonLabel={words.cardCopyButton}
      downloadButtonLabel={words.cardDownloadButton}
      showDescriptionOnPhone
    />
  );
}
