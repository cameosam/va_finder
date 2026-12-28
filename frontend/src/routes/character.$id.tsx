import { createFileRoute } from '@tanstack/react-router'
import { Detail } from '../views'
export const Route = createFileRoute('/character/$id')({
  component: () => <Detail section="character" id={Route.useParams().id} />,
})
