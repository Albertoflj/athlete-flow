import { Button } from "@/components/ui/button"
import { IconLogin, IconLogout } from "@tabler/icons-react"


export default function LogInOut() {
  const isLoggedIn = false;
  return (
    <div className="flex gap-2 items-center">
      {isLoggedIn ? (
        <Button variant="outline">
          <IconLogout size={16} />
          Log Out
        </Button>
      ) : (
        <Button variant="outline">
          <IconLogin size={16} />
          Log In
        </Button>
      )}
    </div>
  );
}
