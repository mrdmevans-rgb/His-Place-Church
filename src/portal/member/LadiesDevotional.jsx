import PersonalDevo from './PersonalDevo'
import { LADIES } from './ladiesData'

// Devotional for ladies: loaded only when someone opens the page.
export default function LadiesDevotional() {
  return <PersonalDevo data={LADIES} kind="ladies" title="Devotional for ladies" />
}
