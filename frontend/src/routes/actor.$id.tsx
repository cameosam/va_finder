import { createFileRoute } from '@tanstack/react-router'
import { Detail } from '../views'
export const Route = createFileRoute('/actor/$id')({
  component: () => <Detail section="actor" id={Route.useParams().id} />,
})
