import PersonalDevo from './PersonalDevo'
import { MEN } from './menData'

// Devotional for men: loaded only when someone opens the page.
export default function MenDevotional() {
  return <PersonalDevo data={MEN} kind="men" title="Devotional for men" />
}
