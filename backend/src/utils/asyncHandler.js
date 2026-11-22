// -------wrapper function using Promise------
const asyncHandler = (requestHandler) => {
    return (req,res,next)=>{
        Promise.resolve(requestHandler(req,res,next)).catch((err)=>next(err))
    }
}

export {asyncHandler}

//---> A wrapper function is a function that:
// -Takes another function as input.
// -Wraps extra logic around it (before, after, or on error).
// -Then calls the original function.


// Why Use Wrapper Functions?
// -->Problem Without  Wrapper	 
// Every function needs its own try-catch	 
// You want to log, modify, or handle things globally
// You want reusable, clean code

// -->Solution With Wrapper
// Wrap once, apply everywhere
// Add it all inside the wrapper
// Wrapper keeps the original function unchanged


// -------wrapper function using try-catch------
// const asyncHandler = (fn)=>async (req,res,next)=>{
//     try{
//         await fn(req,res,next)
//     }
//     catch(error){
//         res.status(error.code||500).json({
//             success:false,
//             message:error.message
//         })
//     }
// }