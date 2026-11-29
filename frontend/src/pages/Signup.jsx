import { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Layers } from 'lucide-react';

export default function Signup() {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const { register } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            await register(username, email, password);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to register');
        }
    };

    return (
        <div className="min-h-screen bg-neutral-950 flex flex-col justify-center items-center p-4">
            <div className="max-w-md w-full bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl p-8 relative overflow-hidden">
                {/* Decorative background glow */}
                <div className="absolute top-[-50px] right-[-50px] w-40 h-40 bg-teal-500/20 rounded-full blur-3xl pointer-events-none"></div>
                <div className="absolute bottom-[-50px] left-[-50px] w-40 h-40 bg-purple-500/20 rounded-full blur-3xl pointer-events-none"></div>

                <div className="text-center mb-8 relative z-10">
                    <div className="flex justify-center mb-4">
                        <div className="p-3 bg-neutral-800/80 rounded-xl border border-neutral-700">
                            <Layers className="text-teal-400 w-8 h-8" />
                        </div>
                    </div>
                    <h2 className="text-3xl font-bold tracking-tight text-white mb-2">Create Account</h2>
                    <p className="text-neutral-400">Join the lightning-fast P2P network</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-6 text-sm text-center">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
                    <div>
                        <label className="block text-sm font-medium text-neutral-300 mb-1.5">Username</label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full bg-neutral-800 border-neutral-700 border text-white rounded-xl px-4 py-3 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all"
                            placeholder="fastyuser"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-neutral-300 mb-1.5">Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-neutral-800 border-neutral-700 border text-white rounded-xl px-4 py-3 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all"
                            placeholder="you@example.com"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-neutral-300 mb-1.5">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-neutral-800 border-neutral-700 border text-white rounded-xl px-4 py-3 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all"
                            placeholder="••••••••"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        className="w-full bg-teal-500 hover:bg-teal-400 text-neutral-950 font-semibold rounded-xl px-4 py-3 mt-2 transition-colors shadow-lg shadow-teal-500/20"
                    >
                        Create Account
                    </button>
                </form>

                <p className="mt-8 text-center text-sm text-neutral-400 relative z-10">
                    Already have an account?{' '}
                    <button onClick={() => navigate('/login')} className="text-teal-400 hover:text-teal-300 font-medium cursor-pointer bg-transparent border-none p-0 inline">
                        Sign in instead
                    </button>
                </p>
            </div>
        </div>
    );
}
