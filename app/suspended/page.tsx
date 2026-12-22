import { signOut } from "@/app/actions/account";
export default function Suspended() {
  return <main className="mx-auto max-w-md px-5 py-20"><h1>Your account is suspended</h1><p className="my-4">Contact the Deal Sprint team if you think this is a mistake.</p><form action={signOut}><button className="btn-quiet">Sign out</button></form></main>;
}
