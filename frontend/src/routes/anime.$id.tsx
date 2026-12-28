import { createFileRoute } from '@tanstack/react-router'
import { Detail } from '../views'
export const Route = createFileRoute('/anime/$id')({
  component: () => <Detail section="anime" id={Route.useParams().id} />,
})
