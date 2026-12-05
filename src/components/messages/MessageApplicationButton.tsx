import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Button that opens the conversation about an application. */
export function MessageApplicationButton({
  applicationId,
  label = 'Message',
  size = 'sm',
  variant = 'outline',
}: {
  applicationId: number;
  label?: string;
  size?: 'sm' | 'default';
  variant?: 'outline' | 'ghost' | 'default';
}) {
  return (
    <Button asChild size={size} variant={variant}>
      <Link to={`/messages?application=${applicationId}`} onClick={(e) => e.stopPropagation()}>
        <MessageSquare className="h-4 w-4" /> {label}
      </Link>
    </Button>
  );
}
