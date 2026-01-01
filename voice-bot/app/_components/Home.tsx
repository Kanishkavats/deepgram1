import Link from "next/link";

export default function Header() {
    return (
        <header className="w-full p-4 border-b bg-white flex justify-between items-center">
            <Link href="/" className="font-bold text-xl">VoiceBot</Link>
        </header>
    );
}
